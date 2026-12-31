"use server";

import type { InviteAnswer, InviteInput, InviteStep } from "@/lib/invites/invite.types";
import { emailPasswordLink, googleFor, leaveOther, openStoreFrom } from "@/lib/invites/open-invite.server";

/** The buttons of an invite's page (F-202d). The token is checked again each time; everything else is in open-invite.server. */
export async function openStore(token: string, input: InviteInput): Promise<InviteAnswer> {
  return openStoreFrom(token, input);
}

export async function signOutAndContinue(token: string): Promise<InviteStep> {
  return leaveOther(token);
}

export async function sendPasswordLink(token: string): Promise<InviteStep> {
  return emailPasswordLink(token);
}

export async function startWithGoogle(token: string, locale: string): Promise<InviteStep & { url?: string }> {
  return googleFor(token, locale);
}
