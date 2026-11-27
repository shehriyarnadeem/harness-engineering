import "../server/env";
import { clearEvents } from "../harness/db";

await clearEvents();
console.log("event_log cleared");
process.exit(0);