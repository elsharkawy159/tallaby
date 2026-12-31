import type { User } from "@supabase/supabase-js";
import { logServerError } from "@workspace/db/log";
import { getTeamMember, linkAtSignIn, type LinkProof, type TeamMember } from "@workspace/lib/sales/server";
import type { createClient } from "@/supabase/server";

type Auth = Awaited<ReturnType<typeof createClient>>["auth"];

/**
 * Gives an employee who just signed in the record that waits for their email (F-202d). Only an
 * email Supabase says is confirmed counts, and only with a `proof` that it is really them.
 * `failed`: we couldn't look, which is logged.
 */
export async function linkEmployee(user: Pick<User, "id" | "email" | "email_confirmed_at"> | null | undefined, proof: LinkProof): Promise<TeamMember | null | "failed"> {
  if (!user?.email || !user.email_confirmed_at) return null;
  try {
    return await linkAtSignIn(user.id, user.email, proof);
  } catch (error) {
    logServerError("sales", "linking an employee at sign-in failed", { userId: user.id }, error);
    return "failed";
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

/**
 * Whether the session was made this way, from the `amr` claim that Supabase signs: `oauth` is
 * Google, `recovery` the link of a reset email. Supabase calls the claim optional, so without
 * it the answer is no. `jwt` for a session made in this request.
 */
export async function sessionMadeBy(auth: Auth, method: "oauth" | "recovery", jwt?: string): Promise<boolean> {
  try {
    const amr: unknown = (await auth.getClaims(jwt)).data?.claims.amr;
    return Array.isArray(amr) && amr.some((entry) => (typeof entry === "string" ? entry : entry?.method) === method);
  } catch {
    return false;
  }
}
