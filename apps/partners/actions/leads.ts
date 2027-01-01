"use server";

import { refresh } from "next/cache";
import type { LeadErrorCode, LeadInput, LeadResult, LeadStatus } from "@workspace/lib/sales/leads";
import { createLead, logContact, setLeadStatus as saveStatus, updateLead } from "@workspace/lib/sales/server";
import { createSharedRateLimiter } from "@workspace/redis";
import type { LeadItem } from "@/components/leads/leads.lib";
import { findLeads } from "@/lib/leads-view.server";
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

export async function setLeadStatus(input: { leadId: string; status: LeadStatus }): Promise<LeadAnswer> {
  return teamAction("lead status", "leads.own", async (_, userId) => answer(await saveStatus(viewer(userId), input), nothing), workTries);
}

export async function recordContact(input: Parameters<typeof logContact>[1]): Promise<LeadAnswer> {
  return teamAction("lead contact", "leads.own", async (_, userId) => answer(await logContact(viewer(userId), input), nothing), workTries);
}

/** Here and not in the page's address: a name, a phone or an email is somebody's. */
export async function searchLeads(input: { search: string; team?: boolean; page: number }): Promise<LeadAnswer<{ rows: LeadItem[]; total: number; page: number; pages: number }>> {
  return teamAction("search leads", "leads.own", async (id, userId) => ({ error: null, ...(await findLeads({ id, userId }, input)) }), workTries);
}
