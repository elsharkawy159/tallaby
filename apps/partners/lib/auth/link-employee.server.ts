import { logServerError } from "@workspace/db/log";
import { getTeamMember, linkAtSignIn, type InvitationRefusal, type TeamMember } from "@workspace/lib/sales/server";
import type { createClient } from "@/supabase/server";
import type { AuthError } from "./auth.lib";

type Auth = Awaited<ReturnType<typeof createClient>>["auth"];

const REFUSED = { invitation: "invitation_used", password: "invitation_password", contact: "invitation_contact" } as const satisfies Record<InvitationRefusal, AuthError>;

/** Supabase may not answer, and the record stays locked until it does. */
const SECONDS_TO_END_SESSIONS = 8;

/**
 * Opens an employee's record for who just signed in with the token of their invitation (F-202d).
 * Null: they are in. Their other sessions end first; when that fails nothing is linked, and
 * trying again finishes it.
 */
export async function linkEmployee(auth: Auth, userId: string, token: string, how: "password" | "google"): Promise<AuthError | null> {
  const endOtherSessions = async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => void (timer = setTimeout(() => reject(new Error("Supabase didn't answer")), SECONDS_TO_END_SESSIONS * 1000)));
    const { error } = await Promise.race([auth.signOut({ scope: "others" }), late]).finally(() => clearTimeout(timer));
    if (error) throw error;
  };
  try {
    const answer = await linkAtSignIn(userId, token, how, endOtherSessions);
    if (typeof answer !== "string") return null;
    if (answer === "contact") logServerError("sales", "an invitation wasn't opened: the login has an identity with another email", { userId });
    return REFUSED[answer];
  } catch (error) {
    logServerError("sales", "linking an employee at sign-in failed", { userId }, error);
    return "generic";
  }
}

/** The employee behind a login, for what a page can do without: trouble is logged and counts as nobody. */
export async function findEmployee(userId: string): Promise<TeamMember | null> {
  try {
    return await getTeamMember(userId);
  } catch (error) {
    logServerError("sales", "looking for an employee failed", { userId }, error);
    return null;
  }
}

const GOOGLE_MINUTES = 10;

/** Whether this session was made with Google just now, from the `amr` claim that Supabase signs. The claim is optional: without it the answer is no. */
export async function cameWithGoogle(auth: Auth): Promise<boolean> {
  try {
    const amr: unknown = (await auth.getClaims()).data?.claims.amr;
    return Array.isArray(amr) && amr.some((entry) => entry?.method === "oauth" && Date.now() / 1000 - entry.timestamp < GOOGLE_MINUTES * 60);
  } catch {
    return false;
  }
}
