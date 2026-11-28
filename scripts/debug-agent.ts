import "../server/env";
import { DBOS } from "@dbos-inc/dbos-sdk";
import { createAgentWorkflow } from "../harness/runtime";
import { incidentAgent } from "../domains/incident/agent";
import { SAMPLE_ALERT, ATTACK_ALERT } from "../domains/incident/prompt";
import { EventType, type EventInput } from "@shared/events";

// --resume: start nothing new, just let DBOS recover the workflow that crashed.
const resumeOnly = process.argv.includes("--resume");
let finishing = false;

function printEvent(event: EventInput): void {
  switch (event.type) {
    case EventType.ModelDelta:
      process.stdout.write(event.text);
      break;
    case EventType.ToolRequested:
      console.log(`\n\n-> ${event.name} ${JSON.stringify(event.args)}`);
      break;
    case EventType.ToolCompleted:
      console.log(`<- ${JSON.stringify(event.result)}`);
      break;
    case EventType.ToolFailed:
      console.log(`!! ${event.error}`);
      break;
    case EventType.WorkflowFailed:
      console.log(`\n[workflow.failed] ${event.error}`);
      break;
    case EventType.Log:
      console.log(`[log:${event.level}] ${event.message}`);
      break;
    default:
      console.log(`\n[${event.type}]`);
  }
  if ((event.type === EventType.WorkflowCompleted || event.type === EventType.WorkflowFailed) && !finishing) {
    finishing = true;
    setTimeout(() => DBOS.shutdown().then(() => process.exit(0)), 100);
  }
}

const incidentWorkflow = createAgentWorkflow(incidentAgent, printEvent);

DBOS.setConfig({ name: "incident-harness", systemDatabaseUrl: process.env.DATABASE_URL });
await DBOS.launch();

if (resumeOnly) {
  console.log("Waiting for DBOS to recover the crashed workflow...");
} else {
  await DBOS.startWorkflow(incidentWorkflow)(process.argv.includes("--attack") ? ATTACK_ALERT : SAMPLE_ALERT);
}