import { connection } from "next/server";
import { cache } from "react";
import { getBillingStateForDisplay } from "@workspace/lib/billing/server";

/**
 * Billing settings and the current rate for page renders and read-only
 * displays: once per request (React cache()) and through a 60 s in-memory memo
 * per server process (`getBillingStateForDisplay`), never `@workspace/cache`
 * (CLAUDE.md rule 8). What a seller sees may be up to 60 s behind the switch
 * or the Admin's rate (owner, 2026-11-30). The layout reads it for the EGP
 * rate, the display order lock and the welcome gift. A fee, a top-up, an order, a plan
 * or app charge, a ledger write or a cron calls `getBillingState` from
 * `@workspace/lib/billing/server` instead, which reads fresh.
 *
 * `connection()` first: the memo reads the clock, which fails `next build` in a
 * prerender (Cache Components), and a remembered value must not be baked into one.
 */
export const loadBillingState = cache(async () => {
  await connection();
  return getBillingStateForDisplay();
});
