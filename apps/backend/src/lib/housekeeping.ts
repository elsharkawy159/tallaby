import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { purgeFinishedOutbox } from "@workspace/db/outbox";
import { purgeExpiredAgentSecrets, purgeOldAgentActivity } from "@workspace/lib/agents/server";
import { purgeImageImportCounters } from "@workspace/lib/products/image-imports/server";

let running = false;

/**
 * One clean-up of what assistants and API keys leave behind (F-17a, F-29): each
 * job on its own, so one that fails doesn't stop the next. Never throws, and
 * never runs twice at once in a process.
 */
export async function runHousekeeping(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (const [name, job] of [
      ["agent activity", purgeOldAgentActivity],
      ["agent secrets", purgeExpiredAgentSecrets],
      ["image import counters", purgeImageImportCounters],
      ["finished follow-up work", () => purgeFinishedOutbox(db)],
    ] as const) {
      try {
        await job();
      } catch (error) {
        logServerError("integration", `housekeeping failed: ${name}`, {}, error);
      }
    }
  } finally {
    running = false;
  }
}
