"use server";

import { headers } from "next/headers";
// eslint-disable-next-line no-restricted-imports -- to Google, outside this site
import { redirect as redirectOut } from "next/navigation";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { noteSignIn } from "@workspace/lib/notifications/server";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { authError, isPassword, readEmail, type AuthError } from "@/lib/auth/auth.lib";
import { nextPath } from "@/lib/auth/next-path.lib";
import { createClient } from "@/supabase/server";

/**
 * Sign-in for freelancers and clients, over the same Supabase accounts as the rest of
 * Tallaby. Nothing here creates a seller, a store or a wallet. Errors come back
 * as keys: production replaces a thrown message with a generic one. `next` is
 * where the page was asked to lead; `nextPath` lets only our own pages through.
 */
export type AuthResult = { error: AuthError } | { error: null };
export type PasswordResult = { error: AuthError } | { error: null; othersSignedOut: boolean };

const TEN_MINUTES = 10 * 60_000;
const signUps = createSharedRateLimiter({ name: "freelancers-signup", limit: 8, windowMs: TEN_MINUTES });
// Many people can share one address (mobile networks), so a guessed account locks long before its network does.
const loginsPerAccount = createSharedRateLimiter({ name: "freelancers-login", limit: 10, windowMs: TEN_MINUTES });
const loginsPerAddress = createSharedRateLimiter({ name: "freelancers-login-ip", limit: 60, windowMs: TEN_MINUTES });
const emails = createSharedRateLimiter({ name: "freelancers-auth-email", limit: 5, windowMs: TEN_MINUTES });
const passwords = createSharedRateLimiter({ name: "freelancers-password", limit: 8, windowMs: TEN_MINUTES });

const clientIp = async () => getClientIp(await headers()) ?? "unknown";
const refuse = (error: AuthError): AuthResult => ({ error });

function failed(what: string, error: Parameters<typeof authError>[0]): AuthResult {
  const key = authError(error);
  if (key === "generic") logServerError("freelancers", `${what} failed`, {}, error);
  return refuse(key);
}

const callbackUrl = async (next: string) => `${talentOrigin()}/api/auth/callback?${new URLSearchParams({ next, locale: await getLocale() })}`;
const go = async (href: string) => redirect({ href, locale: await getLocale() });

export async function logIn(input: { email: string; password: string; next?: string | null }): Promise<AuthResult> {
  const email = readEmail(input.email);
  if (!email) return refuse("invalid_email");
  const ip = await clientIp();
  if (!(await loginsPerAddress.consume(ip)).ok || !(await loginsPerAccount.consume(`${ip}:${email}`)).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: String(input.password) });
  if (error) return failed("login", error);
  noteSignIn(after, "talent", data.user.id);
  return go(nextPath(input.next));
}

/** Without email confirmation Supabase signs them in at once; with it, `error: null` means "check your email". */
export async function signUp(input: { email: string; password: string; next?: string | null }): Promise<AuthResult> {
  const email = readEmail(input.email);
  if (!email) return refuse("invalid_email");
  if (!isPassword(input.password)) return refuse("password_short");
  if (!(await signUps.consume(await clientIp())).ok) return refuse("rate_limited");
  const next = nextPath(input.next, "/welcome");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password: input.password, options: { emailRedirectTo: await callbackUrl(next) } });
  if (error) return failed("sign-up", error);
  // Supabase answers for an existing email with a made-up user that has no identities.
  if (data.user?.identities?.length === 0) return refuse("email_taken");
  if (data.session) noteSignIn(after, "talent", data.user?.id);
  return data.session ? go(next) : { error: null };
}

export async function resendConfirmation(input: string, next?: string | null): Promise<AuthResult> {
  const email = readEmail(input);
  if (!email) return refuse("invalid_email");
  if (!(await emails.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: await callbackUrl(nextPath(next, "/welcome")) } });
  return error ? failed("resend", error) : { error: null };
}

export async function continueWithGoogle(next?: string | null): Promise<AuthResult> {
  if (!(await loginsPerAddress.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: await callbackUrl(nextPath(next)), skipBrowserRedirect: true } });
  if (error || !data.url) return failed("google", error ?? { message: "no address" });
  return redirectOut(data.url);
}

/** Answers the same whether the email has an account or not. */
export async function sendResetLink(input: string): Promise<AuthResult> {
  const email = readEmail(input);
  if (!email) return refuse("invalid_email");
  if (!(await emails.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: await callbackUrl("/reset-password") });
  return error ? failed("reset link", error) : { error: null };
}

/** Asks the Auth server, not the token: a session that was signed out must not change a password. */
async function changePassword(password: unknown): Promise<AuthResult> {
  if (!isPassword(password)) return refuse("password_short");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return refuse("signed_out");
  if (!(await passwords.consume(data.user.id)).ok) return refuse("rate_limited");
  const { error } = await supabase.auth.updateUser({ password });
  return error ? failed("password change", error) : { error: null };
}

/** From the reset email. Every device signs in again with the new password, this one too. */
export async function resetPassword(password: string): Promise<AuthResult> {
  const result = await changePassword(password);
  if (result.error) return result;
  await (await createClient()).auth.signOut({ scope: "global" });
  return go("/login?notice=password_saved");
}

/** From the settings page: this device stays signed in. Once the password is saved the answer says so, whatever happens to the other devices. */
export async function updatePassword(password: string): Promise<PasswordResult> {
  const { error } = await changePassword(password);
  return error ? { error } : { error: null, othersSignedOut: (await signOutOthers()).error === null };
}

export async function signOutOthers(): Promise<AuthResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  return error ? failed("sign out others", error) : { error: null };
}

/** This browser only. The session is shared, so it ends in the seller dashboard here too. */
export async function signOut(): Promise<void> {
  await (await createClient()).auth.signOut({ scope: "local" });
  await go("/login");
}
