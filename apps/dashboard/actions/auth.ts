"use server";

import { createClient } from "@/supabase/server";
import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getAuthResult } from "@/lib/auth/session.server";
import { afterSignupPath } from "@/lib/auth/after-signup.lib";
import { createSharedRateLimiter } from "@workspace/redis";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { noteSignIn } from "@workspace/lib/notifications/server";

/**
 * Auth actions return their error text instead of throwing it: in production
 * Next.js replaces a thrown server-action message with a generic English one,
 * so a thrown "wrong password" never reached the seller.
 */
export type AuthActionResult = {
  error: string | null;
  /** Set when the account exists but its email is not confirmed yet (offer a resend). */
  code?: "emailNotConfirmed";
};

// Shared through Redis when it is on, else per instance (@workspace/redis).
const resendLimiter = createSharedRateLimiter({ name: "signup-resend", limit: 3, windowMs: 10 * 60_000 });

async function clientKey(): Promise<string> {
  const h = await headers();
  return getClientIp(h) ?? "unknown";
}

export const getUser = async () => {
  const { data, error } = await getAuthResult();

  if (error) {
    throw new Error(error.message);
  }
  return data;
};

export const login = async (email: string, password: string): Promise<AuthActionResult> => {
  const supabase = await createClient();
  const t = await getTranslations("auth.errors");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.includes("Invalid login credentials")) return { error: t("invalidCredentials") };
    if (error.message.includes("Email not confirmed")) {
      return { error: t("emailNotConfirmed"), code: "emailNotConfirmed" };
    }
    if (/rate limit/i.test(error.message)) return { error: t("rateLimited") };
    return { error: t("generic") };
  }

  // Access is decided by the sellers row (see lib/auth/seller-access.ts), not
  // by user_metadata.is_seller. Pending/suspended sellers may sign in; the
  // dashboard layout shows them a status screen instead of the dashboard.
  // Users without a seller row (e.g. customers) stay signed in: the layout
  // sends them to /signup to create their store (PLAN.md P2-04).
  if (!data.user) return { error: t("userNotFound") };
  noteSignIn(after, "dashboard", data.user.id);
  return { error: null };
};

export const resetPassword = async (email: string): Promise<AuthActionResult> => {
  const supabase = await createClient();
  const t = await getTranslations("auth.errors");

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // The link signs them in (the callback exchanges the code), then opens the "set a new password" page.
    // Clicking it changes nothing: the password changes only when they submit that page.
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/api/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });

  if (error) {
    if (error.message.includes("Invalid email")) return { error: t("invalidEmail") };
    if (error.message.includes("rate limit")) return { error: t("rateLimited") };
    if (error.message.includes("not found")) return { error: t("accountNotFound") };
    return { error: t("generic") };
  }
  return { error: null };
};

/**
 * Sets the new password for the signed-in recovery session (the reset email link signs the user in
 * through /api/auth/callback). Signs the session out afterwards, so they sign in with the new password.
 */
export const updatePassword = async (password: string): Promise<AuthActionResult> => {
  const t = await getTranslations("auth.errors");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return { error: t("passwordTooShort") };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t("resetLinkExpired") };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/same password|different from the old/i.test(error.message)) return { error: t("samePassword") };
    if (/rate limit/i.test(error.message)) return { error: t("rateLimited") };
    if (/weak|least \d+ characters/i.test(error.message)) return { error: t("passwordTooShort") };
    return { error: t("generic") };
  }
  await supabase.auth.signOut();
  return { error: null };
};

/** Sends the signup confirmation email again (signup "check your email" screen, and login when unconfirmed). */
export const resendConfirmation = async (email: string, next?: string | null): Promise<AuthActionResult> => {
  const t = await getTranslations("auth.errors");
  if (!(await resendLimiter.consume(await clientKey())).ok) return { error: t("rateLimited") };

  const address = String(email ?? "").trim().slice(0, 254);
  if (!address.includes("@")) return { error: t("invalidEmail") };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: address,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/api/auth/callback?next=${encodeURIComponent(afterSignupPath(next) ?? "/")}` },
  });
  if (error) return { error: /rate limit/i.test(error.message) ? t("rateLimited") : t("generic") };
  return { error: null };
};

export const logout = async () => {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
};

/**
 * "Sign in to another account": ends this browser's session only (the account
 * stays signed in on other devices) and opens the login page, where Google asks
 * which account to use.
 */
export const switchAccount = async () => {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect({ href: "/login?switch=1", locale: await getLocale() });
};
