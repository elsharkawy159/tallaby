import { cache } from "react";
import { logServerError } from "@workspace/db/log";
import { endOtherSessions } from "@workspace/lib/auth";
import { getTeamMember, linkAtSignIn, worksHereToday, type InvitationRefusal, type TeamMember } from "@workspace/lib/sales/server";
import type { createClient } from "@/supabase/server";
import type { AuthError } from "./auth.lib";

type Auth = Awaited<ReturnType<typeof createClient>>["auth"];

const REFUSED = { invitation: "invitation_used", password: "invitation_password", new_password: "invitation_new_password", contact: "invitation_contact" } as const satisfies Record<InvitationRefusal, AuthError>;

/**
 * Opens an employee's record for who just signed in with the token of their invitation (F-202d).
 * Null: they are in. Their other sessions end first; when that fails nothing is linked, and
 * trying again finishes it.
 */
export async function linkEmployee(auth: Auth, userId: string, token: string, how: "password" | "google"): Promise<AuthError | null> {
  try {
    const answer = await linkAtSignIn(userId, token, how, () => endOtherSessions(auth, userId));
    if (typeof answer !== "string") return null;
    if (answer === "contact") logServerError("sales", "an invitation wasn't opened: the login has an identity with another email", { userId });
    return REFUSED[answer];
  } catch (error) {
    logServerError("sales", "linking an employee at sign-in failed", { userId }, error);
    return "generic";
  }
}

/** The employee behind a login, for what a page can do without: trouble is logged and counts as nobody. Asked once for a page. */
export const findEmployee = cache(async (userId: string): Promise<TeamMember | null> => {
  try {
    return await getTeamMember(userId);
  } catch (error) {
    logServerError("sales", "looking for an employee failed", { userId }, error);
    return null;
  }
});

/**
 * Whether this partner works at Tallaby today, so that no new merchant counts for them. Also
 * true for somebody `findEmployee` doesn't find yet, who has no team pages. Asked once for a page.
 */
export const worksHere = cache(async (userId: string): Promise<boolean> => {
  try {
    return await worksHereToday(userId);
  } catch (error) {
    logServerError("sales", "asking whether a partner works here failed", { userId }, error);
    return false;
  }
});

const GOOGLE_MINUTES = 10;

/**
 * Whether this session was made with Google just now, from the `amr` claim that Supabase signs.
 * The claim is optional: `unknown` when it doesn't say how and when.
 */
export async function cameWithGoogle(auth: Auth): Promise<"yes" | "no" | "unknown"> {
  const amr: unknown = (await auth.getClaims().catch(() => null))?.data?.claims.amr;
  if (!Array.isArray(amr) || !amr.length || !amr.every((entry) => typeof entry?.method === "string" && typeof entry.timestamp === "number")) return "unknown";
  return amr.some((entry) => entry.method === "oauth" && Date.now() / 1000 - entry.timestamp < GOOGLE_MINUTES * 60) ? "yes" : "no";
}
