"use server";

import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { sendPartnerCloseCodeEmail } from "@workspace/lib/orders";
import { closePartner, createCloseCode, getClosing, type ClosingAmounts } from "@workspace/lib/partners/server";
import { redirect } from "@/i18n/navigation";
import { fewTries, ownAction, type OwnActionError } from "@/lib/own-action.server";
import { createClient } from "@/supabase/server";

export type CloseError = OwnActionError | "code_not_sent" | "codes_limit" | "wrong_code" | "no_code";

/** Above what the database allows, 5 tries for each of 3 codes an hour: a new code must never meet a closed door. */
const tries = fewTries("close", 20);

/** The codes are hashed with it. Empty, anyone who can read the table could work them out: then there are no codes. */
function closeSecret(partnerId: string): string | null {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) logServerError("referrals", "closing is off: REVALIDATE_SECRET is empty", { partnerId });
  return secret || null;
}

/** Emails the code, and answers with the amounts as they are now: the page may have been open for a while. */
export async function sendCloseCode(): Promise<({ error: null } & ClosingAmounts) | { error: CloseError }> {
  return ownAction(
    "close code",
    async (partnerId) => {
      const secret = closeSecret(partnerId);
      if (!secret) return { error: "code_not_sent" as const };
      const made = await createCloseCode(partnerId, secret);
      if (made === "rate_limited") return { error: "codes_limit" as const };
      if (!made) return { error: "closed" as const };
      const sent = await sendPartnerCloseCodeEmail({ codeId: made.id, code: made.code, locale: await getLocale() });
      if (!sent.success) {
        logServerError("referrals", "close code email not sent", { partnerId, codeId: made.id });
        return { error: "code_not_sent" as const };
      }
      const { lost, open } = await getClosing(partnerId);
      return { error: null, lost, open };
    },
    { fresh: true, whenSuspended: "allow" },
  );
}

/** Closes the partner account only, and only for the amounts the page showed. A seller stays signed in to their store; anyone else has nothing left to be signed in to. */
export async function closeAccount(code: string, shown: ClosingAmounts): Promise<{ error: CloseError } | ({ error: "amount_changed" } & ClosingAmounts)> {
  return ownAction(
    "closing",
    async (partnerId) => {
      const secret = closeSecret(partnerId);
      if (!secret) return { error: "generic" as const };
      const { hasStore } = await getClosing(partnerId);
      const closed = await closePartner(partnerId, code, secret, shown);
      if (!closed.success) return closed.error === "amount_changed" ? { error: closed.error, lost: closed.lost, open: closed.open } : { error: closed.error };
      if (!hasStore) await signOutHere(partnerId);
      return redirect({ href: hasStore ? "/join" : "/login?notice=closed", locale: await getLocale() });
    },
    { fresh: true, whenSuspended: "allow", tries },
  );
}

/** The account is closed either way: still signed in, they land on /join, which says so. */
async function signOutHere(partnerId: string): Promise<void> {
  try {
    const { error } = await (await createClient()).auth.signOut({ scope: "local" });
    if (error) throw error;
  } catch (error) {
    logServerError("referrals", "signing out after closing failed", { partnerId }, error);
  }
}
