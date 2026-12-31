"use server";

import { refresh } from "next/cache";
import type { InviteErrorCode, InviteResult, PartnerInviteInput, TeamInviteInput } from "@workspace/lib/sales/invites";
import { cancelInvite, createInvite } from "@workspace/lib/sales/server";
import { TEAM_ONLY_ERRORS } from "@/components/invite/invite.lib";
import { fewTries, ownAction, type OwnActionError } from "@/lib/own-action.server";
import { teamAction, type TeamActionError } from "@/lib/team-action.server";

export type InviteError = InviteErrorCode | OwnActionError | TeamActionError;
export type InviteAnswer = { error: null } | { error: InviteError; fields?: string[] };

/** Refused tries save no row, so the day's limits don't count them. */
const partnerTries = fewTries("invites", 60);
const teamTries = fewTries("team-invites", 60);

/** What the page hears: never the id of what was saved. */
function answer(result: InviteResult<object>): InviteAnswer {
  // Only for a list that changed. After a refusal that takes the window away, it says why first and asks for the page itself (`useInviteWindow`).
  if (result.ok) refresh();
  return result.ok ? { error: null } : { error: result.error, ...(result.fields && { fields: result.fields }) };
}

/** The same without a word about whose address it is. The rules never give a partner these. */
function partnerAnswer(result: InviteResult<object>): InviteAnswer {
  if (!result.ok && (TEAM_ONLY_ERRORS as readonly string[]).includes(result.error)) return { error: "generic" };
  return answer(result);
}

/** A partner's invite by email, or their note of one they send on WhatsApp themselves. A number is refused, like anything else that isn't in the schema. */
export async function inviteMerchant(input: PartnerInviteInput): Promise<InviteAnswer> {
  return ownAction("invite", async (id) => partnerAnswer(await createInvite({ kind: "partner", id }, input)), { tries: partnerTries });
}

export async function cancelMerchantInvite(inviteId: string): Promise<InviteAnswer> {
  return ownAction("cancel invite", async (id) => partnerAnswer(await cancelInvite({ kind: "partner", id }, inviteId)), { tries: partnerTries });
}

export async function inviteMerchantAsTeam(input: TeamInviteInput): Promise<InviteAnswer> {
  return teamAction("invite", "invites.send", async (id) => answer(await createInvite({ kind: "employee", id }, input)), teamTries);
}

export async function cancelTeamInvite(inviteId: string): Promise<InviteAnswer> {
  return teamAction("cancel invite", "invites.send", async (id) => answer(await cancelInvite({ kind: "employee", id }, inviteId)), teamTries);
}
