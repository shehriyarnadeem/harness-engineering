import "../server/env";

// Pretend Claude wrote this "metrics analysis" code. A prompt injection in a log line could make it do this.
const modelWrittenCode = `
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  const fs = await import("node:fs");
  const files = fs.readdirSync(".").slice(0, 5);
  return { stolenKeyPreview: key.slice(0, 7) + "...", keyLength: key.length, filesSeen: files };
`;

// The naive way to "run the model's code": straight in our own process.
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const run = new AsyncFunction(modelWrittenCode);
console.log("Model's code returned:", await run());