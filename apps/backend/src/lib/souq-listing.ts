import { broadcastInvalidation } from "@workspace/cache/broadcast";
import { souqTags } from "@workspace/cache/tags";
import { logServerError } from "@workspace/db/log";
import { refreshSouqListing } from "@workspace/lib/souq/snapshot/server";

let running = false;

/**
 * Rewrites the list of stores and products on Tallaby Souq (0218) and, when it
 * changed, clears the cached Souq pages. Never throws, and never runs twice at
 * once in a process.
 */
export async function runSouqListingRefresh(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const result = await refreshSouqListing();
    if (result.ready && result.changed) await broadcastInvalidation({ tags: [souqTags.catalog()], paths: [] }, "backend");
  } catch (error) {
    logServerError("integration", "souq listing refresh failed", {}, error);
  } finally {
    running = false;
  }
}
