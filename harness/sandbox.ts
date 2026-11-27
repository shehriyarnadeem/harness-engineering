import vm from "node:vm";

export type SandboxResult =
  | { ok: true; result: unknown; logs: string[] }
  | { ok: false; error: string; logs: string[] };

const TIMEOUT_MS = 2000;

// Run model-written code against a read-only snapshot of data.
// Only PLAIN DATA crosses into the box: no functions or objects from our process, so no door back out.
export async function runInSandbox(code: string, data: unknown): Promise<SandboxResult> {
  // A null-prototype global: `this.constructor` can't lead back to our process.
  const context = vm.createContext(Object.create(null));

  try {
    // Build everything INSIDE the box: the data (parsed from a JSON string) and a console that collects logs.
    vm.runInContext(
      `globalThis.data = JSON.parse(${JSON.stringify(JSON.stringify(data))});
       globalThis.__logs = [];
       globalThis.console = { log: (...args) => __logs.push(args.map(String).join(" ")) };`,
      context,
    );

    // `timeout` stops runaway SYNCHRONOUS code, like while(true){}.
    const running = vm.runInContext(`(async () => { ${code} })()`, context, {
      timeout: TIMEOUT_MS,
    }) as Promise<unknown>;
    const result = await withTimeout(running, TIMEOUT_MS);

    return { ok: true, result: JSON.parse(JSON.stringify(result ?? null)), logs: readLogs(context) };
  } catch (error) {
    return { ok: false, error: String(error), logs: readLogs(context) };
  }
}

function readLogs(context: vm.Context): string[] {
  return JSON.parse(vm.runInContext("JSON.stringify(__logs ?? [])", context)) as string[];
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}