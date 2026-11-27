import { randomUUID } from "node:crypto";
import { EventType, type AgentEvent, type EventInput } from "@shared/events";
import { saveEvent, loadEvents, clearEvents } from "./db";


// In-memory event bus. Restart the server and the log is gone (Chapter 2 fixes this).

type Listener = (event: AgentEvent) => void;
const listeners = new Set<Listener>();
const log: AgentEvent[] = [];

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function emit(input: EventInput): Promise<void> {
  const event: AgentEvent = { ...input, id: randomUUID(), ts: Date.now() };
  if (event.type !== EventType.ModelDelta) await saveEvent(event);
  for (const listener of listeners) listener(event);
}

export const history = loadEvents;
export const clearHistory = clearEvents;