import { serveStatic } from "@hono/node-server/serve-static";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { HonoAdapter } from "@bull-board/hono";
import type { Queue } from "bullmq";
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { secureHeaders } from "hono/secure-headers";
import type { WorkerStatus } from "./queues";

/** A pass over the outbox runs every 2 s; this long without a good one means it is stuck. */
const STUCK_SECONDS = 180;

/**
 * The worker's only pages: `/health` for Docker (is the process working?),
 * `/status` for the uptime check (is everything well? names only, no counts or
 * data), and Bull Board behind a password, read-only: failed work is tried
 * again from Admin › System, which records who did it.
 */
export function createWorkerApp({
  status,
  queues,
  board,
  boardFiles,
}: {
  status: () => Promise<WorkerStatus>;
  queues: readonly Queue[];
  board: { user: string; password: string } | null;
  /** The folder that holds Bull Board's own `dist`. */
  boardFiles: string;
}): Hono {
  const app = new Hono();

  // Redis being down is not a reason to restart: the worker does the follow-up work itself meanwhile.
  app.get("/health", async (c) => {
    const { outboxPassAgo } = await status();
    const ok = outboxPassAgo < STUCK_SECONDS;
    return c.json({ ok }, ok ? 200 : 503);
  });

  app.get("/status", async (c) => {
    const state = await status();
    const ok = state.redis === "ready" && state.outboxPassAgo < STUCK_SECONDS && state.lateSchedules.length === 0 && state.failedSchedules.length === 0;
    return c.json({ ok, redis: state.redis, late: state.lateSchedules, failed: state.failedSchedules }, ok ? 200 : 503);
  });

  if (board) {
    const adapter = new HonoAdapter(serveStatic).setBasePath("/queues");
    createBullBoard({
      queues: queues.map((queue) => new BullMQAdapter(queue, { readOnlyMode: true })),
      serverAdapter: adapter,
      options: { uiBasePath: boardFiles, uiConfig: { boardTitle: "Tallaby jobs" } },
    });
    app.use("/queues/*", secureHeaders(), basicAuth({ username: board.user, password: board.password }));
    app.route("/queues", adapter.registerPlugin() as unknown as Hono);
  }

  return app;
}
