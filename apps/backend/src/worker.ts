import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { readWorkerConfig } from "./worker/config";
import { startBackgroundLoops } from "./worker/loops";
import { startQueues } from "./worker/queues";
import { createWorkerApp } from "./worker/worker-app";

/**
 * The worker container (docs/plans/redis-bullmq.md §9, docs/ops/jobs-runbook.md):
 * the backend's image and code with another entry. It does everything that
 * isn't a request: orders' follow-up work and the clock jobs through BullMQ,
 * and the send loops and clean-ups. Once it runs, the backend gets
 * BACKGROUND_WORK=off; both at once is safe.
 */

const config = readWorkerConfig();
const background = startBackgroundLoops();
const queues = await startQueues(config);

// Beside the bundle in the image; from node_modules under tsx.
const here = path.dirname(fileURLToPath(import.meta.url));
const boardFiles = [path.join(here, "bull-board"), path.resolve(here, "../node_modules/@bull-board/ui")].find((folder) =>
  existsSync(path.join(folder, "dist")),
);
if (config.board && !boardFiles) throw new Error("Bull Board's files are missing from the image");

const app = createWorkerApp({ status: queues.status, queues: queues.queues, board: config.board, boardFiles: boardFiles ?? "" });
const server = serve({ fetch: app.fetch, port: config.port, hostname: "0.0.0.0" }, (info) => {
  console.log(`Worker listening on ${info.port}; ${config.schedules.length} schedules; job screen ${config.board ? "on" : "off"}`);
});

let closing = false;
/** Under the container's 30 s stop time. What isn't finished is taken over by its lease or BullMQ's stalled check. */
const STOP_MS = 25_000;

function shutdown(signal: NodeJS.Signals): void {
  if (closing) return;
  closing = true;
  console.log(`Worker received ${signal}, finishing`);
  setTimeout(() => process.exit(0), STOP_MS).unref();
  void Promise.allSettled([queues.stop(), background.stop(), new Promise((resolve) => server.close(resolve))]).then(() => process.exit(0));
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
