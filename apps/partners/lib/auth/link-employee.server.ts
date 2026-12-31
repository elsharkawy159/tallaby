import type { User } from "@supabase/supabase-js";
import { logServerError } from "@workspace/db/log";
import { linkAtSignIn, type TeamMember } from "@workspace/lib/sales/server";

/**
 * Gives an employee who just signed in the record that waits for their email (F-202d). Only an
 * email Supabase says is confirmed counts. A failure is logged and never stops the sign-in: the
 * pages try again.
 */
export async function linkEmployee(user: Pick<User, "id" | "email" | "email_confirmed_at"> | null | undefined): Promise<TeamMember | null> {
  if (!user?.email || !user.email_confirmed_at) return null;
  try {
    return await linkAtSignIn(user.id, user.email);
  } catch (error) {
    logServerError("sales", "linking an employee at sign-in failed", { userId: user.id }, error);
    return null;
  }
}
