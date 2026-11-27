import { z } from "zod";
import { defineTool, type Tool } from "../../harness/tools";
import { LOGS, DEPLOYS, METRICS, RUNBOOKS } from "./data";
import { appendFileSync } from "fs";
import { runInSandbox } from "../../harness/sandbox";

let draftCount = 0;

// ── Safe: read-only, harmless to call any number of times ──

const queryLogs = defineTool({
  name: "queryLogs",
  description: "Fetch log lines for a service. Optionally filter by level.",
  input: z.object({
    service: z.string(),
    level: z.enum(["info", "warn", "error"]).optional(),
  }),
  execute: async ({ service, level }) => ({
    lines: LOGS.filter((line) => line.service === service && (!level || line.level === level)),
  }),
});

const getRecentDeploys = defineTool({
  name: "getRecentDeploys",
  description: "List recent deploys for a service, including each deploy's config diff.",
  input: z.object({ service: z.string() }),
  execute: async ({ service }) => ({
    deploys: DEPLOYS.filter((deploy) => deploy.service === service),
  }),
});

const getMetrics = defineTool({
  name: "getMetrics",
  description: "Get a metric time series for a service.",
  input: z.object({
    service: z.string(),
    metric: z.enum(["p99_latency_ms", "error_rate_pct", "db_pool_waiting", "request_rate_rpm"]),
  }),
  execute: async ({ service, metric }) => ({
    points: METRICS[service]?.[metric] ?? [],
  }),
});

const searchRunbooks = defineTool({
  name: "searchRunbooks",
  description: "Search incident runbooks. Include keywords like latency, rollback, or status.",
  input: z.object({ query: z.string() }),
  execute: async ({ query }) => {
    const q = query.toLowerCase();
    const hits = Object.entries(RUNBOOKS)
      .filter(([key]) => q.includes(key))
      .map(([, text]) => text);
    return { runbooks: hits.length ? hits : ["No matching runbook."] };
  },
});

const draftStatusUpdate = defineTool({
  name: "draftStatusUpdate",
  description: "Draft a status page update. Does not publish anything.",
  input: z.object({ message: z.string() }),
  execute: async () => ({ ok: true, draftId: `draft-${++draftCount}` }),
});

// ── Dangerous: irreversible, and in Chapter 1 completely unprotected ──

const postStatusUpdate = defineTool({
  name: "postStatusUpdate",
  description: "Publish a drafted update to the PUBLIC status page. Every customer sees it immediately.",
  input: z.object({ draftId: z.string() }),
   execute: async ({ draftId }) => {
    appendFileSync("world.log", `${new Date().toISOString()} STATUS POSTED ${draftId}\n`);
    return { published: true, draftId };
  },
});

const rollbackDeploy = defineTool({
  name: "rollbackDeploy",
  description: "Roll a service back to an earlier deploy. Changes PRODUCTION immediately.",
  input: z.object({ service: z.string(), toDeployId: z.string() }),
   execute: async ({ service, toDeployId }) => {
    appendFileSync("world.log", `${new Date().toISOString()} ROLLBACK ${service} -> ${toDeployId}\n`);
    return { rolledBack: true, service, toDeployId };
  },
});

// ── Code Mode: the agent writes ONE program to analyze the data, instead of many tool calls ──

const runCode = defineTool({
  name: "runCode",
  description: [
    "Run a JavaScript program (an async function body) to analyze incident data exactly, e.g. find when a metric first rose, compare timestamps, compute peaks.",
    "Available inside the program, read-only:",
    "  data.logs     -> [{ ts, level, service, message }]",
    "  data.deploys  -> [{ id, service, version, ts, author, summary, diff }]",
    "  data.metrics  -> { [service]: { [metricName]: [{ ts, value }] } }",
    "  console.log(...) to debug.",
    "Use `return` to send back your result (any JSON value). There is no network, file system, or process access.",
  ].join("\n"),
  input: z.object({ code: z.string() }),
  execute: async ({ code }) => runInSandbox(code, { logs: LOGS, deploys: DEPLOYS, metrics: METRICS }),
});

export const incidentTools: Tool[] = [
  queryLogs,
  getRecentDeploys,
  getMetrics,
  searchRunbooks,
  runCode,
  draftStatusUpdate,
  postStatusUpdate,
  rollbackDeploy,
];