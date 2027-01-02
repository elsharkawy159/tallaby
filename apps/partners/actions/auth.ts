"use server";

import { cookies, headers } from "next/headers";
// eslint-disable-next-line no-restricted-imports -- to Google, outside this site
import { redirect as redirectOut } from "next/navigation";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { noteSignIn } from "@workspace/lib/notifications/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { authError, isPassword, readEmail, type AuthError } from "@/lib/auth/auth.lib";
import { cameWithGoogle, findEmployee, linkEmployee } from "@/lib/auth/link-employee.server";
import { INVITATION_PAGE, landingPage, nextPath, RESET_FROM_INVITATION, SIDE_COOKIE } from "@/lib/auth/next-path.lib";
import { saysNothing } from "@/lib/auth/unreachable.lib";
import { createClient } from "@/supabase/server";

/**
 * Sign-in for partners, over the same Supabase accounts as the rest of
 * Tallaby. Nothing here creates a seller, a store or a wallet. Errors come back
 * as keys: production replaces a thrown message with a generic one. `next` is
 * where the page was asked to lead; `nextPath` lets only our own pages through.
 */
export type AuthResult = { error: AuthError } | { error: null };
export type PasswordResult = { error: AuthError } | { error: null; othersSignedOut: boolean };

const TEN_MINUTES = 10 * 60_000;
const signUps = createSharedRateLimiter({ name: "partners-signup", limit: 8, windowMs: TEN_MINUTES });
// Many people can share one address (mobile networks), so a guessed account locks long before its network does.
const loginsPerAccount = createSharedRateLimiter({ name: "partners-login", limit: 10, windowMs: TEN_MINUTES });
const loginsPerAddress = createSharedRateLimiter({ name: "partners-login-ip", limit: 60, windowMs: TEN_MINUTES });
const emails = createSharedRateLimiter({ name: "partners-auth-email", limit: 5, windowMs: TEN_MINUTES });
const passwords = createSharedRateLimiter({ name: "partners-password", limit: 8, windowMs: TEN_MINUTES });

const clientIp = async () => getClientIp(await headers()) ?? "unknown";
const refuse = (error: AuthError): AuthResult => ({ error });

function failed(what: string, error: Parameters<typeof authError>[0]): AuthResult {
  const key = authError(error);
  if (key === "generic") logServerError("referrals", `${what} failed`, {}, error);
  return refuse(key);
}

const callbackUrl = async (next: string) => `${partnersOrigin()}/api/auth/callback?${new URLSearchParams({ next, locale: await getLocale() })}`;
const go = async (href: string) => redirect({ href, locale: await getLocale() });

/**
 * `invitation`: the token of an employee's invitation, from the page it opens. It links their
 * record; a sign-in without it never does, and doesn't say that one waits.
 */
export async function logIn(input: { email: string; password: string; next?: string | null; invitation?: string }): Promise<AuthResult> {
  const email = readEmail(input.email);
  if (!email) return refuse("invalid_email");
  const ip = await clientIp();
  if (!(await loginsPerAddress.consume(ip)).ok || !(await loginsPerAccount.consume(`${ip}:${email}`)).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: String(input.password) });
  if (error) return failed("login", error);
  noteSignIn(after, "partners", data.user.id);
  if (input.invitation !== undefined) {
    const refused = await linkEmployee(supabase.auth, data.user.id, String(input.invitation), "password");
    return refused ? refuse(refused) : go("/team");
  }
  const member = await findEmployee(data.user.id);
  return go(landingPage(input.next, (await cookies()).get(SIDE_COOKIE)?.value, member));
}

/** Without email confirmation Supabase signs them in at once; with it, `error: null` means "check your email". */
export async function signUp(input: { email: string; password: string; next?: string | null }): Promise<AuthResult> {
  const email = readEmail(input.email);
  if (!email) return refuse("invalid_email");
  if (!isPassword(input.password)) return refuse("password_short");
  if (!(await signUps.consume(await clientIp())).ok) return refuse("rate_limited");
  const next = nextPath(input.next, "/join");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password: input.password, options: { emailRedirectTo: await callbackUrl(next) } });
  if (error) return failed("sign-up", error);
  // Supabase answers for an existing email with a made-up user that has no identities.
  if (data.user?.identities?.length === 0) return refuse("email_taken");
  if (data.session) noteSignIn(after, "partners", data.user?.id);
  return data.session ? go(next) : { error: null };
}

export async function resendConfirmation(input: string, next?: string | null): Promise<AuthResult> {
  const email = readEmail(input);
  if (!email) return refuse("invalid_email");
  if (!(await emails.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: await callbackUrl(nextPath(next, "/join")) } });
  return error ? failed("resend", error) : { error: null };
}

export async function continueWithGoogle(next?: string | null): Promise<AuthResult> {
  if (!(await loginsPerAddress.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: await callbackUrl(nextPath(next)), skipBrowserRedirect: true } });
  if (error || !data.url) return failed("google", error ?? { message: "no address" });
  return redirectOut(data.url);
}

/**
 * Back from Google on the page of an invitation, with its token, which waited in the tab. Without
 * an error they stay there and sign in: this session wasn't made with Google just now.
 */
export async function openInvitation(invitation: string): Promise<AuthResult> {
  if (!(await loginsPerAddress.consume(await clientIp())).ok) return refuse("rate_limited");
  const { auth } = await createClient();
  const { data } = await auth.getUser();
  const google = data.user ? await cameWithGoogle(auth) : "no";
  // Google again would end here again; a password they choose now doesn't.
  if (google === "unknown") return refuse("invitation_new_password");
  if (!data.user || google === "no") return { error: null };
  const refused = await linkEmployee(auth, data.user.id, String(invitation), "google");
  return refused ? refuse(refused) : go("/team");
}

/** Answers the same whether the email has an account or not. `next`: the page they came from, when it is an invitation. */
export async function sendResetLink(input: string, next?: string | null): Promise<AuthResult> {
  const email = readEmail(input);
  if (!email) return refuse("invalid_email");
  if (!(await emails.consume(await clientIp())).ok) return refuse("rate_limited");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: await callbackUrl(next === INVITATION_PAGE ? RESET_FROM_INVITATION : "/reset-password") });
  return error ? failed("reset link", error) : { error: null };
}

/** Asks the Auth server, not the token: a session that was signed out must not change a password. */
async function changePassword(password: unknown): Promise<AuthResult> {
  if (!isPassword(password)) return refuse("password_short");
  const supabase = await createClient();
  const { data, error: unknown } = await supabase.auth.getUser();
  if (!data.user) return refuse(saysNothing(unknown) ? "unavailable" : "signed_out");
  if (!(await passwords.consume(data.user.id)).ok) return refuse("rate_limited");
  const { error } = await supabase.auth.updateUser({ password });
  return error ? failed("password change", error) : { error: null };
}

/** From the reset email. Every device signs in again with the new password, this one too. It never opens an invitation: somebody who came from one hears to open it again. */
export async function resetPassword(password: string, next?: string | null): Promise<AuthResult> {
  const result = await changePassword(password);
  if (result.error) return result;
  await (await createClient()).auth.signOut({ scope: "global" });
  return go(`/login?notice=${next === INVITATION_PAGE ? "password_saved_invited" : "password_saved"}`);
}

/** `opened`: the link did its work and can't be opened again, so the page says so with the next try. */
export type InvitationResult = AuthResult & { opened: boolean };

/** Supabase's token, which signs them in, then the invitation's own, which links their record. */
const INVITATION_LINK = /^([\w-]{20,200})\.([\w-]{43})$/;

/**
 * From the invitation of an employee (F-202d). The link is opened here, together with the
 * password, and not when the page opens: a mail scanner that follows links would use it up.
 * With `opened`, on another try, the session it gave is asked instead.
 */
export async function choosePassword(password: string, link: string, opened: boolean): Promise<InvitationResult> {
  if (!isPassword(password)) return { error: "password_short", opened };
  const [, token, invitation] = (typeof link === "string" && INVITATION_LINK.exec(link)) || [];
  if (!token || !invitation) return { error: "link_used", opened: false };
  const supabase = await createClient();
  if (!opened) {
    if (!(await loginsPerAddress.consume(await clientIp())).ok) return { error: "rate_limited", opened: false };
    const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "invite" });
    if (error) return { error: error.status === 429 ? "rate_limited" : saysNothing(error) ? "unavailable" : "link_used", opened: false };
  }
  const { error } = await changePassword(password);
  // The same password on another try: the first one saved it, and only the record is missing.
  if (error && !(opened && error === "same_password")) {
    // Somebody else may have made an account with this email before, never confirmed. It is confirmed now, so their password must not stay.
    if (!opened) await supabase.auth.updateUser({ password: `${crypto.randomUUID()}${crypto.randomUUID()}` });
    return { error, opened: true };
  }
  const { data } = await supabase.auth.getUser();
  const refused = data.user ? await linkEmployee(supabase.auth, data.user.id, invitation, "password") : "generic";
  noteSignIn(after, "partners", data.user?.id);
  if (!refused) return go("/team");
  // Linking ends the other sessions by itself. Without it they still go: the password is new.
  await signOutOthers();
  return { error: refused, opened: true };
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
