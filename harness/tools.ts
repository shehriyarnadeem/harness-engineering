import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";

// A tool the harness can run. Domains create these with defineTool().
export type Tool = {
  name: string;
  description: string;
  input: z.ZodObject;
  run: (rawInput: unknown) => Promise<unknown>;
};

export function defineTool<Input extends z.ZodObject>(definition: {
  name: string;
  description: string;
  input: Input;
  execute: (args: z.infer<Input>) => Promise<unknown>;
}): Tool {
  return {
    name: definition.name,
    description: definition.description,
    input: definition.input,
    // Model output is untrusted input: validate before executing.
    run: async (rawInput) => definition.execute(definition.input.parse(rawInput)),
  };
}

// The tool menu in the shape Claude's API expects.
export function toAnthropicTools(tools: Tool[]): Anthropic.Tool[] {
  return tools.map((tool) => {
    const { $schema, ...inputSchema } = z.toJSONSchema(tool.input);
    return {
      name: tool.name,
      description: tool.description,
      input_schema: inputSchema as Anthropic.Tool.InputSchema,
    };
  });
}

export async function runTool(tools: Tool[], name: string, rawInput: unknown): Promise<unknown> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  return tool.run(rawInput);
}