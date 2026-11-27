import type { Tool} from "./tools";

export type Agent = {
    name: string;
    systemPrompt: string;
    tools: Tool[];
}
