// MUST be first: loads .dev.vars before any module reads env.
import "./env";

import { createServer } from "node:http";
import { DBOS } from "@dbos-inc/dbos-sdk";
import { emit } from "../harness/bus";
import { ensureEventLog } from "../harness/db";
import { createAgentWorkflow } from "../harness/runtime";
import { incidentAgent } from "../domains/incident/agent";
import { EventType } from "@shared/events";
import { createHttpApp } from "./http";
import { startWebSocketTransport } from "./ws";

const PORT = Number(process.env.PORT ?? 8787);


// Register before launch, so DBOS knows how to recover it.
const incidentWorkflow = createAgentWorkflow(incidentAgent, emit);

function startIncident(input: string): void {
  DBOS.startWorkflow(incidentWorkflow)(input).catch((error) => {
    emit({ type: EventType.Log, level: "error", message: String(error) });
  });
}

async function main(): Promise<void> {
  await ensureEventLog();

  DBOS.setConfig({ name: "incident-harness", systemDatabaseUrl: process.env.DATABASE_URL });
  // Also RESUMES any workflow that was running when the process died.
  // The conductor key is optional: without it, there's simply no web console.
  await DBOS.launch({ conductorKey: process.env.DBOS_CONDUCTOR_KEY });

  const server = createServer(createHttpApp());
  startWebSocketTransport(server, startIncident);
  server.listen(PORT, () => {
    console.log(`harness server listening on http://localhost:${PORT}  (ws: /ws)`);
  });
}

main().catch((error) => {
  console.error("failed to start:", error);
  process.exit(1);
});