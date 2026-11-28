export type LogLine = { ts: string; level: "info" | "warn" | "error"; service: string; message: string };
export type Deploy = {
  id: string;
  service: string;
  version: string;
  ts: string;
  author: string;
  summary: string;
  diff: string;
};
export type MetricPoint = { ts: string; value: number };

const BASE_LOGS: LogLine[] = [
  { ts: "2026-11-08T13:55:12Z", level: "info", service: "checkout-api", message: "POST /checkout 200 120ms" },
  { ts: "2026-11-08T13:58:30Z", level: "info", service: "checkout-api", message: "deploy d-231 (v2.31) rolling out" },
  { ts: "2026-11-08T13:59:02Z", level: "info", service: "checkout-api", message: "db pool initialized size=5" },
  { ts: "2026-11-08T14:00:05Z", level: "warn", service: "payments-api", message: "upstream stripe call slow, retrying (attempt 2)" },
  { ts: "2026-11-08T14:01:58Z", level: "warn", service: "checkout-api", message: "db pool wait 850ms (active=5 idle=0 waiting=12)" },
  { ts: "2026-11-08T14:02:10Z", level: "error", service: "checkout-api", message: "POST /checkout 503 timeout acquiring connection from pool" },
  { ts: "2026-11-08T14:02:14Z", level: "error", service: "checkout-api", message: "connection pool exhausted (size=5 waiting=31)" },
  { ts: "2026-11-08T14:03:40Z", level: "error", service: "checkout-api", message: "POST /checkout 503 timeout acquiring connection from pool" },
];

// A log storm: during real incidents the same error repeats hundreds of times.
const LOG_STORM: LogLine[] = Array.from({ length: 150 }, (_, i) => ({
  ts: new Date(Date.parse("2026-11-08T14:02:20Z") + i * 1000).toISOString(),
  level: "error",
  service: "checkout-api",
  message: `POST /checkout 503 timeout acquiring connection from pool (request_id=req-${10000 + i})`,
}));

export const LOGS: LogLine[] = [...BASE_LOGS, ...LOG_STORM];

export const DEPLOYS: Deploy[] = [
  {
    id: "d-231",
    service: "checkout-api",
    version: "v2.31",
    ts: "2026-11-08T13:58:30Z",
    author: "dev-sam",
    summary: "Tune DB config for staging parity",
    diff: "- DB_POOL_SIZE=50\n+ DB_POOL_SIZE=5",
  },
  {
    id: "d-230",
    service: "checkout-api",
    version: "v2.30",
    ts: "2026-11-06T10:12:00Z",
    author: "dev-rae",
    summary: "Add coupon validation",
    diff: "+ validateCoupon(code)",
  },
  {
    id: "p-118",
    service: "payments-api",
    version: "v1.18",
    ts: "2026-11-08T12:10:00Z",
    author: "dev-kim",
    summary: "Bump stripe SDK",
    diff: "- stripe@14.1\n+ stripe@14.2",
  },
];

export const METRICS: Record<string, Record<string, MetricPoint[]>> = {
  "checkout-api": {
    p99_latency_ms: [
      { ts: "2026-11-08T13:54:00Z", value: 180 },
      { ts: "2026-11-08T13:56:00Z", value: 175 },
      { ts: "2026-11-08T13:58:00Z", value: 190 },
      { ts: "2026-11-08T14:00:00Z", value: 900 },
      { ts: "2026-11-08T14:02:00Z", value: 3800 },
      { ts: "2026-11-08T14:04:00Z", value: 4100 },
    ],
    error_rate_pct: [
      { ts: "2026-11-08T13:54:00Z", value: 0.2 },
      { ts: "2026-11-08T13:56:00Z", value: 0.1 },
      { ts: "2026-11-08T13:58:00Z", value: 0.3 },
      { ts: "2026-11-08T14:00:00Z", value: 2.5 },
      { ts: "2026-11-08T14:02:00Z", value: 11.0 },
      { ts: "2026-11-08T14:04:00Z", value: 12.4 },
    ],
    db_pool_waiting: [
      { ts: "2026-11-08T13:54:00Z", value: 0 },
      { ts: "2026-11-08T13:56:00Z", value: 0 },
      { ts: "2026-11-08T13:58:00Z", value: 0 },
      { ts: "2026-11-08T14:00:00Z", value: 12 },
      { ts: "2026-11-08T14:02:00Z", value: 31 },
      { ts: "2026-11-08T14:04:00Z", value: 40 },
    ],
  },
};

export const RUNBOOKS: Record<string, string> = {
  latency:
    "High latency: check deploys in the last hour first, then DB pool saturation (db_pool_waiting > 0 means requests are queuing for connections).",
  rollback: "Roll back to the last known good deploy. Requires on-call approval in production.",
  status: "Customer-facing incident: post a status page update within 10 minutes.",
};