import type Anthropic from "@anthropic-ai/sdk";
import { client } from "./model";

const MAX_CONTEXT_TOKENS = 6000;
const KEEP_RECENT_TURNS = 2;
const SUMMARY_MODEL = "claude-haiku-5-5";

// One turn = Claude's reply + the tool results we sent back. Always kept together.
type Turn = Anthropic.MessageParam[];
type Summarizer = (oldTurns: Turn[], previousSummary: string) => Promise<string>;

// The agent's working memory for ONE incident: the pinned alert, a running summary, and recent turns.
export class Memory {
  private task: string;
  private summary = "";
  private turns: Turn[] = [];

  constructor(task: string) {
    this.task = task;
  }

  // What Claude reads this turn.
  messages(): Anthropic.MessageParam[] {
    const first = this.summary ? `${this.task}\n\nSummary of the investigation so far:\n${this.summary}` : this.task;
    return [{ role: "user", content: first }, ...this.turns.flat()];
  }

  addTurn(reply: Anthropic.Message, results: Anthropic.ToolResultBlockParam[]): void {
    this.turns.push([
      { role: "assistant", content: reply.content },
      { role: "user", content: results },
    ]);
  }

  isTooBig(inputTokens: number): boolean {
    return inputTokens > MAX_CONTEXT_TOKENS && this.turns.length > KEEP_RECENT_TURNS;
  }

  // Fold the old turns into the summary, keeping the most recent ones word for word.
  async compact(summarizer: Summarizer): Promise<{ summarizedTurns: number; summary: string }> {
    const oldTurns = this.turns.splice(0, this.turns.length - KEEP_RECENT_TURNS);
    this.summary = await summarizer(oldTurns, this.summary);
    return { summarizedTurns: oldTurns.length, summary: this.summary };
  }
}

// Ask the small, cheap model to compress old turns into facts.
export async function summarize(oldTurns: Turn[], previousSummary: string): Promise<string> {
  const response = await client.messages.create({
    model: SUMMARY_MODEL,
    max_tokens: 1024,
    system:
      "You compress an incident investigation. Keep every concrete fact: services, deploy IDs, timestamps, " +
      "metric values, error messages and counts, and every action already taken (rollbacks, status posts). " +
      "Drop repetition. Plain text, under 250 words.",
    messages: [
      {
        role: "user",
        content: `Previous summary:\n${previousSummary || "(none)"}\n\nNew turns to fold in:\n${JSON.stringify(oldTurns)}`,
      },
    ],
  });
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
} 