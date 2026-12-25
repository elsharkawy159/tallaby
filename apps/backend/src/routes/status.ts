import { Hono } from "hono";
import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { readOutboxHealth, type OutboxHealth } from "@workspace/db/outbox";

/** Work waits seconds; this long means nobody does it. Admin › System uses the same line. */
const STUCK_SECONDS = 600;
/** One failure is Admin's to look at; this many in an hour is an outage. */
const FAILED_PER_HOUR = 5;
/** The page is public, so one database read answers everybody for a while. */
const CACHE_MS = 15_000;

export const isHealthy = (health: Pick<OutboxHealth, "oldestDueSeconds" | "failedLastHour">): boolean =>
  health.oldestDueSeconds <= STUCK_SECONDS && health.failedLastHour < FAILED_PER_HOUR;

let cached: { at: number; ok: Promise<boolean> } | null = null;

async function check(): Promise<boolean> {
  try {
    return isHealthy(await readOutboxHealth(db));
  } catch (error) {
    logServerError("integration", "status check failed", {}, error);
    return false;
  }
}

/** `GET /api/status` for the uptime workflow: 200 or 503, and nothing about why. */
const app = new Hono();
app.get("/", async (c) => {
  if (!cached || Date.now() - cached.at >= CACHE_MS) cached = { at: Date.now(), ok: check() };
  const ok = await cached.ok;
  return c.json({ ok }, ok ? 200 : 503, { "Cache-Control": "no-store" });
});

export default app;
