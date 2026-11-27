import type { Agent } from "../../harness/agent";
import { incidentTools } from "./tools";
import { SYSTEM_PROMPT } from "./prompt";

export const incidentAgent: Agent = {
  name: "incident-commander",
  systemPrompt: SYSTEM_PROMPT,
  tools: incidentTools,
};