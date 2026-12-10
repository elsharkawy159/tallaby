import { cache } from "react";
import { cacheLife } from "next/cache";
import { isSwitchOn as readSwitch, isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import type { PlatformSwitchKey } from "@workspace/lib/stores/switches";

/**
 * A platform switch (ROADMAP.md F-87a) for page renders and read-only
 * displays: in Next's in-memory `"use cache"` of this server process for 60 s
 * (which also makes it one read per request), over the 60 s memo of
 * `isSwitchOnForRender`, never `@workspace/cache`
 * (CLAUDE.md rule 8). Renders may be up to 60 s behind a flip (owner,
 * 2026-11-30). Transactions and writes read fresh: call `isSwitchOn(key, tx)`
 * from `@workspace/lib/stores/switches/server` there, so the read sees the
 * transaction's snapshot.
 */
export async function readRenderSwitch(key: PlatformSwitchKey): Promise<boolean> {
  "use cache";
  // In a cache scope a prerendered page (a Souq ISR page) may hold the answer;
  // Cache Components refuses an uncached database read and the memo's clock there.
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return isSwitchOnForRender(key);
}

export const isSwitchOn = cache((key: PlatformSwitchKey): Promise<boolean> => readSwitch(key));
