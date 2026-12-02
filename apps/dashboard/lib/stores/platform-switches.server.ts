import { connection } from "next/server";
import { cache } from "react";
import { isSwitchOn as readSwitch, isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import type { PlatformSwitchKey } from "@workspace/lib/stores/switches";

/**
 * A platform switch (ROADMAP.md F-87a) for page renders and read-only
 * displays: once per request with React `cache`, and through a 60 s in-memory
 * memo per server process (`isSwitchOnForRender`), never `@workspace/cache`
 * (CLAUDE.md rule 8). Renders may be up to 60 s behind a flip (owner,
 * 2026-11-30). Transactions and writes read fresh: call `isSwitchOn(key, tx)`
 * from `@workspace/lib/stores/switches/server` there, so the read sees the
 * transaction's snapshot.
 *
 * `connection()` first, as in lib/billing/billing-state.server.ts.
 */
export const readRenderSwitch = cache(async (key: PlatformSwitchKey): Promise<boolean> => {
  await connection();
  return isSwitchOnForRender(key);
});

export const isSwitchOn = cache((key: PlatformSwitchKey): Promise<boolean> => readSwitch(key));
