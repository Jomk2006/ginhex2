"use client";

/**
 * Runs learner Python in a dedicated Web Worker (public/labs/pyodide-worker.js) so an
 * infinite loop or heavy computation cannot freeze the page: after RUN_TIMEOUT_MS the
 * worker is terminated and a fresh one is created on the next run.
 */

const WORKER_URL = "/labs/pyodide-worker.js";
const LOAD_TIMEOUT_MS = 90_000; // first run downloads the WASM runtime
const RUN_TIMEOUT_MS = 10_000; // user code, measured from when it actually starts
const MAX_OUTPUT_CHARS = 20_000;

export interface RunPythonResult {
  output: string;
  error: string | null;
  /** True when the code was stopped for running too long (or the runtime never loaded). */
  timedOut?: boolean;
}

let worker: Worker | null = null;
let nextId = 1;

function resetWorker() {
  worker?.terminate();
  worker = null;
}

function getWorker(baseOverride?: string): Worker {
  if (!worker) {
    const url = baseOverride ? `${WORKER_URL}?base=${encodeURIComponent(baseOverride)}` : WORKER_URL;
    worker = new Worker(url);
  }
  return worker;
}

/** Runs Python source and returns captured stdout, plus any error text (never throws). */
export function runPython(code: string, baseOverride?: string): Promise<RunPythonResult> {
  return new Promise((resolve) => {
    const id = nextId++;
    let w: Worker;
    try {
      w = getWorker(baseOverride);
    } catch {
      resolve({ output: "", error: "Failed to start the Python runtime." });
      return;
    }

    let timer: ReturnType<typeof setTimeout> = setTimeout(() => finish({ output: "", error: null, timedOut: true }), LOAD_TIMEOUT_MS);
    let done = false;

    function finish(result: RunPythonResult) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
      if (result.timedOut || (result.error && result.output === "" && result.error.startsWith("Failed"))) resetWorker();
      resolve(result);
    }

    function onMessage(e: MessageEvent) {
      const m = e.data as { type: string; id: number; output?: string; error?: string | null };
      if (m.id !== id) return;
      if (m.type === "started") {
        clearTimeout(timer);
        timer = setTimeout(() => finish({ output: "", error: null, timedOut: true }), RUN_TIMEOUT_MS);
      } else if (m.type === "result") {
        const output = (m.output ?? "").slice(0, MAX_OUTPUT_CHARS);
        finish({ output, error: m.error ?? null });
      } else if (m.type === "fatal") {
        finish({ output: "", error: m.error ?? "Failed to load the Python runtime." });
      }
    }
    function onError() {
      finish({ output: "", error: "Failed to load the Python runtime." });
    }

    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    w.postMessage({ id, code });
  });
}
