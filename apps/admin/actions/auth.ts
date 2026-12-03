"use server";

import { createClient } from "@/supabase/server";
import { db, eq, users } from "@workspace/db";
import { redirect } from "next/navigation";
import { getAuthUser, getCurrentAdminUser } from "@/lib/auth/admin-auth";

/**
 * Verifies the caller is an authenticated, verified admin/super_admin/
 * moderator (via getCurrentAdminUser — role + isVerified check) and, if so,
 * returns the raw Supabase auth data.
 *
 * Previously this only checked that SOME Supabase session existed —
 * getCurrentAdminUser() existed elsewhere in the codebase with the real
 * role check but was never called from any Server Action. Every one of
 * this function's ~20 call sites across admin's Server Actions is fixed by
 * this one change; the return shape ({ user }) is unchanged so no caller
 * needs to be touched.
 *
 * Both calls below are request-memoized (React.cache), so repeating this
 * guard across a layout, a page and several data functions costs one
 * auth round-trip and one profile query for the whole request.
 */
export const getAdminUser = async () => {
  await getCurrentAdminUser();

  const user = await getAuthUser();

  if (!user) {
    throw new Error("User not authenticated");
  }
  return { user };
};

export const login = async (email: string, password: string) => {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  // Server-side redirect so the login button doesn't stay pending on a
  // client soft-navigation that waits for the heavy dashboard RSC payload.
  redirect("/");
};

export const resetPassword = async (email: string) => {
  const supabase = await createClient();

  // First check if the email belongs to an admin user. Server-side Drizzle:
  // since migration 0049 the anon key can no longer read other users' rows.
  const [userProfile] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  // The same answer for every email: nobody can ask which ones are admins.
  const adminRoles = ["admin", "super_admin", "moderator"];
  if (!userProfile?.role || !adminRoles.includes(userProfile.role)) return;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
  });

  if (error) console.error("[admin] reset password email failed", error.message);
};

export const logout = async () => {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
};
