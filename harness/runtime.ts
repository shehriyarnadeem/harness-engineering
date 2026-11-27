import { DBOS } from "@dbos-inc/dbos-sdk";
import type Anthropic from "@anthropic-ai/sdk";
import { EventType, type Emit, type EventInput } from "@shared/events";
import { client, MODEL } from "./model";
import { runTool, toAnthropicTools } from "./tools";
import type { Agent } from "./agent";

const MAX_STEPS = 10;
const MAX_TOKENS = 4096;

// Turn one agent into a DURABLE workflow. Call this before DBOS.launch().
export function createAgentWorkflow(agent: Agent, emit: Emit) {
  // Emit an event as a durable step, so a replay after a crash doesn't emit it twice.
  const record = (event: EventInput) =>
    DBOS.runStep(async () => { await emit(event); }, { name: event.type });

  async function agentWorkflow(input: string): Promise<void> {
    const workflowId = DBOS.workflowID ?? "unknown";
    await record({ type: EventType.WorkflowStarted, workflowId, input });

    // Still a plain array, but now it's REBUILT on recovery from the saved step results.
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: input }];

    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        // 1. Ask Claude. Durable step: after a crash, the saved reply is reused, not re-requested.
        const reply = await DBOS.runStep(
          () => askClaude(agent, messages, (text) => emit({ type: EventType.ModelDelta, workflowId, text })),
          { name: `model-${step}` },
        );
        messages.push({ role: "assistant", content: reply.content });

        // 2. Done? Report the final answer.
        if (reply.stop_reason === "end_turn") {
          const output = textOf(reply);
          await record({ type: EventType.ModelCompleted, workflowId, text: output });
          await record({ type: EventType.WorkflowCompleted, workflowId, output });
          return;
        }
        if (reply.stop_reason !== "tool_use") {
          throw new Error(`Stopped early: ${reply.stop_reason}`);
        }

        // 3. Run the tools Claude asked for, and send the results back.
        const results = await runToolCalls(agent, reply, workflowId, record);
        messages.push({ role: "user", content: results });
      }
      throw new Error(`Hit the ${MAX_STEPS}-step limit without finishing.`);
    } catch (error) {
      await record({ type: EventType.WorkflowFailed, workflowId, error: String(error) });
    }
  }

  return DBOS.registerWorkflow(agentWorkflow, { name: `agent-${agent.name}` });
}

// One turn: stream Claude's reply, forwarding text as it arrives.
async function askClaude(
  agent: Agent,
  messages: Anthropic.MessageParam[],
  onText: (text: string) => void,
): Promise<Anthropic.Message> {
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: agent.systemPrompt,
    messages,
    tools: toAnthropicTools(agent.tools),
  });
  stream.on("text", onText);
  return stream.finalMessage();
}

// Every tool call is its own durable step: once it finishes, it never runs again.
async function runToolCalls(
  agent: Agent,
  reply: Anthropic.Message,
  workflowId: string,
  record: (event: EventInput) => Promise<void>,
): Promise<Anthropic.ToolResultBlockParam[]> {
  const results: Anthropic.ToolResultBlockParam[] = [];

  for (const block of reply.content) {
    if (block.type !== "tool_use") continue;
    await record({ type: EventType.ToolRequested, workflowId, toolCallId: block.id, name: block.name, args: block.input });

    try {
      const output = await DBOS.runStep(() => runTool(agent.tools, block.name, block.input), {
        name: `tool-${block.name}`,
      });
      crashIfRequested(block.name);
      await record({ type: EventType.ToolCompleted, workflowId, toolCallId: block.id, result: output });
      results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(output) });
    } catch (error) {
      await record({ type: EventType.ToolFailed, workflowId, toolCallId: block.id, error: String(error) });
      results.push({ type: "tool_result", tool_use_id: block.id, content: String(error), is_error: true });
    }
  }

  return results;
}

function textOf(message: Anthropic.Message): string {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

// Fault injection for drills: CRASH_AFTER_TOOL=rollbackDeploy kills the process right after that tool's step is saved.
function crashIfRequested(toolName: string): void {
  if (process.env.CRASH_AFTER_TOOL === toolName) {
    console.error(`\nSIMULATED CRASH right after ${toolName}`);
    process.exit(1);
  }
}