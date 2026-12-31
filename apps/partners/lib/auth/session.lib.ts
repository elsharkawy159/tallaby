import type { Partner } from "@workspace/lib/partners/server";
import type { TeamMember } from "@workspace/lib/sales/server";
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

/** A partner's page, /join, /team itself, or a page under it. */
export type Page = "partner" | "join" | "team_home" | "team";
export type Person = { signedIn: boolean; partner: Partner | null; member: TeamMember | null };

/** Somebody who doesn't work here gets the page of an unknown address, so they never learn that this one exists. */
export const NOT_FOUND = "not_found";

/**
 * The one place that decides who sees what: where a page sends this person, or null to show
 * it. An employee is never sent to /join. They may open it when they have a partner account,
 * to finish it or read why it is closed, or once they left. Who is paused or left has one
 * page, /team, that says so. `member` is null while `sales_team_open` is off.
 */
export function elsewhere(page: Page, { signedIn, partner, member }: Person): string | null {
  const entry = entryFor(partner, signedIn);
  if (entry === "signed_out") return SESSION_ENDED;
  if (page === "partner") return entry !== "ready" && member ? "/team" : partnerPageRedirect(entry);
  if (page === "join") return !partner && member && member.status !== "ended" ? "/team" : joinPageRedirect(entry);
  if (!member) return NOT_FOUND;
  return page === "team" && member.status !== "active" ? "/team" : null;
}

/** The way from the team to an employee's own partner account, or null without one. `label` is a key of `team`. */
export function partnerSide(partner: Partner | null): PartnerSide | null {
  if (!partner) return null;
  const entry = entryFor(partner, true);
  return { href: entry === "ready" ? "/overview" : "/join", label: entry === "join" ? "finishPartner" : "toPartner" };
}
export type PartnerSide = { href: "/overview" | "/join"; label: "toPartner" | "finishPartner" };
