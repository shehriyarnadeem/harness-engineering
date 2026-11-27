import "../server/env";
import { ensureEventLog, saveEvent, loadEvents } from "../harness/db";
import { EventType } from "@shared/events";

await ensureEventLog();
await saveEvent({ type: EventType.Log, level: "info", message: "hello durable world", id: "test-1", ts: Date.now() });
console.log(await loadEvents());
process.exit(0);