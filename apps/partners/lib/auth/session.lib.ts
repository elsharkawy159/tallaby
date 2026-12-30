import type { Partner } from "@workspace/lib/partners/server";
import { SESSION_ENDED } from "./page-access.lib";

export type Entry = "signed_out" | "join" | "closed" | "ready";

/** How far someone gets. Closing clears the terms, so `closed` is asked first: only an admin opens the account again. */
export function entryFor(partner: Partner | null, signedIn: boolean): Entry {
  if (!signedIn) return "signed_out";
  if (partner?.status === "closed") return "closed";
  return partner?.termsAccepted ? "ready" : "join";
}

/** Where a dashboard page sends them, or null to show it. A suspended partner is `ready`: they can read everything. */
export const partnerPageRedirect = (entry: Entry) => (entry === "ready" ? null : entry === "signed_out" ? SESSION_ENDED : "/join");

/** The same for /join, which tells a closed partner what to do. */
export const joinPageRedirect = (entry: Entry) => (entry === "ready" ? "/overview" : entry === "signed_out" ? SESSION_ENDED : null);
