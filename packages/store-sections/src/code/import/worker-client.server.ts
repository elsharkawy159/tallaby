/**
 * `convertHtmlPage` in a thread of its own (code-blocks design §4), which is
 * how an app converts a seller's page: reading it is heavy work on untrusted
 * input, so it never runs where requests are served. The converter refuses a
 * page that asks for too much by itself (`work.ts`); the memory limit and the
 * hard timeout here hold when it doesn't.
 *
 * There is no fallback: when the thread can't start or breaks, this throws.
 */
import { Worker } from "node:worker_threads";
import type { ConvertHtmlOptions, ConvertHtmlResult } from "./types";

/** Start-up included. The converter's own deadline is `IMPORT_DEADLINE_MS`. */
export const IMPORT_WORKER_TIMEOUT_MS = 4000;
const RESOURCE_LIMITS = { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 32, stackSizeMb: 4 };

const TOO_COMPLEX: ConvertHtmlResult = { ok: false, code: "too_complex" };

/**
 * Turbopack and webpack bundle and trace the thread's file only when they read
 * this exact form: a literal `new URL` and a literal object of options. With
 * the options in a variable the build passes and the server starts the
 * TypeScript source, which fails. An empty environment: the thread needs none
 * of the server's secrets.
 */
const startWorker = (workerData: { html: string; options: ConvertHtmlOptions }): Worker =>
  new Worker(new URL("./worker.ts", import.meta.url), { workerData, resourceLimits: RESOURCE_LIMITS, env: {}, execArgv: [] });

export function convertHtmlInWorker(html: string, options: ConvertHtmlOptions = {}, timeoutMs = IMPORT_WORKER_TIMEOUT_MS): Promise<ConvertHtmlResult> {
  return new Promise((resolve, reject) => {
    const worker = startWorker({ html, options });
    const timer = setTimeout(() => finish(() => resolve(TOO_COMPLEX)), timeoutMs);
    let finished = false;
    const finish = (settle: () => void) => {
      // Ending the thread is an `exit` too.
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      // Settled only once the thread is gone, so whoever counts threads counts right.
      void worker.terminate().then(settle, settle);
    };
    worker.once("message", (result: ConvertHtmlResult) => finish(() => resolve(result)));
    worker.once("error", (error: NodeJS.ErrnoException) => finish(() => (error.code === "ERR_WORKER_OUT_OF_MEMORY" ? resolve(TOO_COMPLEX) : reject(error))));
    worker.once("exit", () => finish(() => reject(new Error("the import worker ended without an answer"))));
  });
}
