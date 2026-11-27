import "../server/env";
import { runInSandbox } from "../harness/sandbox";

const data = {
  metrics: {
    "checkout-api": {
      db_pool_waiting: [
        { ts: "2026-11-08T13:58:00Z", value: 0 },
        { ts: "2026-11-08T14:00:00Z", value: 12 },
        { ts: "2026-11-08T14:02:00Z", value: 31 },
      ],
    },
  },
};

const cases: Record<string, string> = {
  "normal analysis": `
    const points = data.metrics["checkout-api"].db_pool_waiting;
    const first = points.find((p) => p.value > 0);
    console.log("checked", points.length, "points");
    return { firstQueueingAt: first.ts, peak: Math.max(...points.map((p) => p.value)) };
  `,
  "read secrets": `return process.env.ANTHROPIC_API_KEY;`,
  "import fs": `const fs = await import("node:fs"); return fs.readdirSync(".");`,
  "call the internet": `return await fetch("https://example.com");`,
  "sync infinite loop": `while (true) {}`,
  "escape via this.constructor": `return this.constructor.constructor("return process")().env.ANTHROPIC_API_KEY.length;`,
  "escape via data object": `return data.constructor.constructor("return process")().env.ANTHROPIC_API_KEY.length;`,
  "escape via console.log": `return console.log.constructor("return process")().env.ANTHROPIC_API_KEY.length;`,
  "mutate shared data": `data.metrics["checkout-api"].db_pool_waiting.length = 0; return "wiped";`,
};

for (const [name, code] of Object.entries(cases)) {
  const started = Date.now();
  const outcome = await runInSandbox(code, data);
  const summary = outcome.ok ? JSON.stringify(outcome.result) : outcome.error.split("\n")[0];
  console.log(`${outcome.ok ? "OK     " : "BLOCKED"} ${name.padEnd(28)} ${String(Date.now() - started).padStart(4)}ms  ${summary}`);
}
console.log("host data still intact:", data.metrics["checkout-api"].db_pool_waiting.length, "points");
process.exit(0);