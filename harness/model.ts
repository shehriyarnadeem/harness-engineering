import Anthropic from "@anthropic-ai/sdk";

// One client for the whole app. Reads ANTHROPIC_API_KEY from the environment.
export const client = new Anthropic();
export const MODEL = "claude-sonnet-5-5";