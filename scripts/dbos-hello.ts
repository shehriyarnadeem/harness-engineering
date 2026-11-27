import "../server/env";
import { appendFileSync } from "node:fs";
import { DBOS } from "@dbos-inc/dbos-sdk";

// Three steps. Step 2 is a real-world side effect (it writes to world.log).
async function step1(): Promise<string> {
  console.log("  EXECUTING step 1: look up the customer");
  return "customer-42";
}

async function step2(customer: string): Promise<string> {
  console.log("  EXECUTING step 2: send email  <-- side effect");
  appendFileSync("world.log", `${new Date().toISOString()} EMAIL SENT to ${customer}\n`);
  return "email-sent";
}

async function step3(): Promise<string> {
  console.log("  EXECUTING step 3: write report");
  return "report-done";
}

async function demoWorkflow(name: string): Promise<string> {
  console.log(`workflow body running (id: ${DBOS.workflowID})`);

  const customer = await DBOS.runStep(step1, { name: "step1" });
  const email = await DBOS.runStep(() => step2(customer), { name: "step2" });

  const report = await DBOS.runStep(step3, { name: "step3" });
  return `${name}: ${customer}, ${email}, ${report}`;
}

const demo = DBOS.registerWorkflow(demoWorkflow, { name: "demoWorkflow" });

DBOS.setConfig({ name: "chatbot-agent", systemDatabaseUrl: process.env.DATABASE_URL });
console.log("conductor key loaded:", Boolean(process.env.DBOS_CONDUCTOR_KEY));
await DBOS.launch({ conductorKey: process.env.DBOS_CONDUCTOR_KEY });

// A fixed workflow ID: starting the "same" workflow again never runs it twice.
const handle = await DBOS.startWorkflow(demo, { workflowID: "hello-2" })("demo");
console.log("RESULT:", await handle.getResult());

await DBOS.shutdown();
process.exit(0);