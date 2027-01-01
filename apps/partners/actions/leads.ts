"use server";

import { refresh } from "next/cache";
import { CHANGE_MAX, type LeadErrorCode, type LeadInput, type LeadResult, type LeadsChanged, type LeadStatus } from "@workspace/lib/sales/leads";
import { assignLeads, changeLeads as saveChanges, createLead, logContact, setLeadStatus as saveStatus, updateLead, type LogContactInput } from "@workspace/lib/sales/server";
import { createSharedRateLimiter } from "@workspace/redis";
import type { BoardColumn, BoardData, BoardSizes, LeadCard } from "@/components/leads/board.lib";
import type { LeadItem } from "@/components/leads/leads.lib";
import { boardOf, cardView, findLeads, nextCards } from "@/lib/leads-view.server";
import { leadsQuery, type AddressParams } from "@/lib/list-query.lib";
import { fewTries } from "@/lib/own-action.server";
import { teamAction, type TeamActionError } from "@/lib/team-action.server";

export type LeadError = LeadErrorCode | TeamActionError;
/** `leadId`, with `is_lead`: the one in the way, when this person may open it. */
export type LeadRefused = { error: LeadError; fields?: string[]; leadId?: string };
export type LeadAnswer<T = object> = ({ error: null } & T) | LeadRefused;

/** Adding and editing together, saved or not (ruling L-11): each says whether a phone or an email is in the system, so nobody asks for a whole list. */
const typedTries = createSharedRateLimiter({ name: "partners-team-leads", limit: 100, windowMs: 24 * 60 * 60_000 });
const workTries = fewTries("team-leads-work", 200);

/** What the page hears. The page itself comes again when something was saved, or when somebody else had: after another refusal it would take away what was typed. */
function answer<T extends object, Shown extends object>(result: LeadResult<T>, shown: (saved: T) => Shown): LeadAnswer<Shown> {
  if (result.ok || result.error === "changed") refresh();
  if (result.ok) return { error: null, ...shown(result) };
  return { error: result.error, ...(result.fields && { fields: result.fields }), ...(result.leadId && { leadId: result.leadId }) };
}
const nothing = () => ({});
const viewer = (userId: string) => ({ kind: "member", userId }) as const;

export async function addLead(input: LeadInput): Promise<LeadAnswer<{ leadId: string }>> {
  return teamAction("add lead", "leads.own", async (_, userId) => answer(await createLead(viewer(userId), input), ({ leadId }) => ({ leadId })), typedTries);
}

/** The fields that changed. `seenAt`: the `updatedAt` the page was opened with. */
export async function saveLead(input: { leadId: string; seenAt: string } & LeadInput): Promise<LeadAnswer<{ updatedAt: string }>> {
  return teamAction("save lead", "leads.own", async (_, userId) => answer(await updateLead(viewer(userId), input), ({ updatedAt }) => ({ updatedAt })), typedTries);
}

/** `from`: the status the page showed. Somebody may have changed it since. */
export async function setLeadStatus(input: { leadId: string; from: LeadStatus; status: LeadStatus }): Promise<LeadAnswer> {
  return teamAction("lead status", "leads.own", async (_, userId) => answer(await saveStatus(viewer(userId), input), nothing), workTries);
}

export async function recordContact(input: LogContactInput & { entryKey: string }): Promise<LeadAnswer> {
  return teamAction("lead contact", "leads.own", async (_, userId) => answer(await logContact(viewer(userId), input), nothing), workTries);
}

/** Here and not in the page's address: a name, a phone or an email is somebody's. `whose`: as in the address of the list it is searched from. */
export async function searchLeads(input: { search: string; whose?: string; page: number }): Promise<LeadAnswer<{ rows: LeadItem[]; total: number; page: number; pages: number }>> {
  return teamAction("search leads", "leads.own", async (id, userId, { employed }) => (employed ? { error: null, ...(await findLeads({ id, userId }, input)) } : { error: "not_allowed" }), workTries);
}

/** A card put in another column. `from` is the column it was taken from: somebody may have moved it since. Refused: `card` is as it is saved now, null when it isn't theirs any more. */
export async function moveLead({ leadId, from, status }: { leadId: string; from: LeadStatus; status: LeadStatus }): Promise<LeadAnswer | (LeadRefused & { card: LeadCard | null })> {
  return teamAction(
    "move lead",
    "leads.own",
    async (id, userId) => {
      const result = await saveStatus(viewer(userId), { leadId, from, status });
      // Also after a refusal: nothing is typed on a board, and it showed something old.
      refresh();
      return result.ok ? { error: null } : { error: result.error, ...(result.leadId && { leadId: result.leadId }), card: await cardView({ id, userId }, leadId) };
    },
    workTries,
  );
}

/** Where a card is now, after a move whose answer never came. */
export async function findCard({ leadId }: { leadId: string }): Promise<LeadAnswer<{ card: LeadCard | null }>> {
  return teamAction("find card", "leads.own", async (id, userId) => ({ error: null, card: await cardView({ id, userId }, leadId) }), workTries);
}

/** The next cards of a column. `filters` are those of the page's address, and read as such. */
export async function moreCards({ status, seen, filters }: { status: LeadStatus; seen: string[]; filters: AddressParams }): Promise<LeadAnswer<BoardColumn>> {
  return teamAction("more cards", "leads.own", async (id, userId) => ({ error: null, ...(await nextCards({ id, userId }, leadsQuery(filters), status, seen)) }), workTries);
}

/** The board as it is now, with as many cards of a status as it had: after "Show more", a page that comes again holds only the first. */
export async function boardAgain({ sizes, filters }: { sizes: BoardSizes; filters: AddressParams }): Promise<LeadAnswer<{ board: BoardData }>> {
  return teamAction("board again", "leads.own", async (id, userId) => ({ error: null, board: await boardOf({ id, userId }, leadsQuery(filters), sizes) }), workTries);
}

export async function changeLeads(input: Parameters<typeof saveChanges>[1]): Promise<LeadAnswer<LeadsChanged>> {
  return teamAction("change leads", "leads.own", async (_, userId) => answer(await saveChanges(viewer(userId), input), ({ changed, refused }) => ({ changed, refused })), workTries);
}

/** Gives leads to somebody of the manager's own team, evenly to several of them, or back to the team. */
export async function giveLeads({ leadIds, to }: { leadIds: string[]; to: { memberId: string } | { evenly: string[] } | "team" }): Promise<LeadAnswer<{ moved: number; skipped: number }>> {
  return teamAction(
    "give leads",
    "leads.assign",
    async (id, userId) => {
      // `assignLeads` takes more, for an admin.
      if (new Set(leadIds).size > CHANGE_MAX) return { error: "too_many" };
      const result = await assignLeads(viewer(userId), { leadIds, to: to === "team" ? { teamManagerId: id } : to });
      // The people to choose from are old.
      if (!result.ok && result.error === "assignee_invalid") refresh();
      return answer(result, ({ moved, skipped }) => ({ moved, skipped }));
    },
    workTries,
  );
}
