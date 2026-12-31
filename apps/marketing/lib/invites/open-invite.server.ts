/**
 * What the page behind an invite's button does (ROADMAP.md F-202d). The link proves the address:
 * the email always comes from the invite, found by the token, and never from the browser.
 *
 * - Nobody has the address: a confirmed login with the password they choose.
 * - Somebody typed it and never confirmed it: whoever has the link takes that login over. The
 *   password is new, everything the other one left goes, and their sessions end. Supabase has no
 *   "only if still unconfirmed": a confirmation that lands in the moment between our last look and
 *   its answer loses its password to whoever has the link. Accepted, because that is somebody who
 *   reads the invited mailbox.
 * - A confirmed login: they sign in as always. This page never changes its password.
 * - Its owner has a store: the invite is over, as any link that doesn't work.
 *
 * The admin client is only asked after the token and the limits. The token is in no answer, log
 * line, cookie or address made here.
 */
import { headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { endOtherSessions, inTime, isOutage, isPassword, saysNothing } from "@workspace/lib/auth";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { isInviteLink, readInvite, readInvitedLogin, storeFromInvite, withInvitedLogin } from "@workspace/lib/sales/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { completeSignup } from "@/components/marketing/signup/signup-complete.server";
import { GOOGLE_RETURN } from "@/components/marketing/signup/signup-hint.lib";
import { clearSignupIntentCookie, setSignupHintCookie } from "@/components/marketing/signup/signup-intent.server";
import { checkStoreChoice } from "@/components/marketing/signup/store-choice.server";
import { DASHBOARD_URL, SITE_URL } from "@/lib/marketing/site.lib";
import { createClient } from "@/supabase/server";
import type { InviteAnswer, InviteError, InviteInput, InviteMode, InviteStep, InviteView } from "./invite.types";

type OpenInvite = Extract<Awaited<ReturnType<typeof readInvite>>, { state: "open" }>;
type Auth = Awaited<ReturnType<typeof createClient>>["auth"];
/** Who is signed in in this browser: nobody, the invited address, or somebody else. */
type Visitor = { is: "nobody" } | { is: "invited"; user: User } | { is: "other"; email: string | null };

const windowMs = 10 * 60_000;
// Only wrong links count here: many merchants can share one address (mobile networks), and a real link always opens.
const wrongLinks = createSharedRateLimiter({ name: "invite-open-wrong", limit: 60, windowMs });
const triesPerAddress = createSharedRateLimiter({ name: "invite-open-ip", limit: 60, windowMs });
const triesPerInvite = createSharedRateLimiter({ name: "invite-open", limit: 10, windowMs });
// The smaller buttons, apart from the tries for a store.
const stepsPerAddress = createSharedRateLimiter({ name: "invite-step-ip", limit: 60, windowMs });
// A link that is over: Supabase says whose store it made.
const endedLinks = createSharedRateLimiter({ name: "invite-open-ended", limit: 10, windowMs });
const passwordLinks = createSharedRateLimiter({ name: "invite-password-link", limit: 3, windowMs });

const clientIp = async () => getClientIp(await headers()) ?? "unknown";
const canTry = async (invite: OpenInvite) => (await triesPerAddress.consume(await clientIp())).ok && (await triesPerInvite.consume(invite.inviteId)).ok;

async function findInvite(token: unknown): Promise<OpenInvite | null> {
  const invite = typeof token === "string" ? await readInvite(token) : null;
  return invite?.state === "open" ? invite : null;
}
/** The same for a used, old, cancelled or made-up link. */
const noInvite = async () => ((await wrongLinks.consume(await clientIp())).ok ? "invalid" : "busy");

const owns = (user: User, email: string) => user.email?.toLowerCase() === email.toLowerCase() && Boolean(user.email_confirmed_at);

/** The session's user, from Supabase itself. Throws when it can't be asked: that isn't "signed out". */
async function signedInUser(auth: Auth): Promise<User | null> {
  try {
    const { data, error } = await auth.getUser();
    if (saysNothing(error)) throw error;
    return data.user;
  } catch (error) {
    if (isOutage(error)) throw error;
    // A damaged cookie: that session is over.
    return null;
  }
}

async function whoIsHere(auth: Auth, email: string): Promise<Visitor> {
  const user = await signedInUser(auth);
  if (!user) return { is: "nobody" };
  if (owns(user, email)) return { is: "invited", user };
  // A login with this address that nobody confirmed proves nothing: it is taken over below.
  return user.email?.toLowerCase() === email.toLowerCase() ? { is: "nobody" } : { is: "other", email: user.email || null };
}

async function modeOf(email: string, visitor: Visitor): Promise<InviteMode> {
  if (visitor.is === "other") return { kind: "other", email: visitor.email };
  if (visitor.is === "invited") return { kind: "signed_in" };
  const login = await readInvitedLogin(email);
  if (login?.state === "blocked") return { kind: "contact" };
  return login?.state === "confirmed" ? { kind: "sign_in", password: login.password, google: login.google } : { kind: "new" };
}

function failed(what: string, error: unknown): "failed" {
  logServerError("sales", `an invite's page: ${what}`, {}, error);
  return "failed";
}

/** What the page shows. Changes nothing but the invite's "opened": mail programs open links by themselves. */
export async function viewInvite(token: string): Promise<InviteView> {
  try {
    const invite = await findInvite(token);
    if (!invite) return { state: await noInvite() };
    const { auth } = await createClient();
    return { state: "open", from: invite.from, email: invite.email, mode: await modeOf(invite.email, await whoIsHere(auth, invite.email)) };
  } catch (error) {
    return { state: failed("not shown", error) };
  }
}

type LoginReady = "made" | "taken_over" | "exists";

/** Makes the login, or takes over one that was never confirmed. One at a time for an address. */
const prepareLogin = (email: string, password: unknown): Promise<LoginReady | InviteError> =>
  withInvitedLogin(email, async (login) => {
    if (login?.state === "blocked") return "contact";
    if (login?.state === "confirmed") return "exists";
    if (!isPassword(password)) return "passwordRules";
    const { admin } = getServiceClient().auth;
    const { error } = await inTime(
      login
        ? // Supabase also ends every session of the login with its new password, and every link that waited in an email.
          admin.updateUserById(login.id, { password, email_confirm: true, user_metadata: Object.fromEntries(login.metadataKeys.map((key) => [key, null])) })
        : admin.createUser({ email, password, email_confirm: true }),
    );
    if (!error) return login ? "taken_over" : "made";
    if (error.code === "weak_password") return "weakPassword";
    if (error.status === 429) return "busy";
    throw error;
  });

async function signIn(auth: Auth, email: string, password: unknown): Promise<User | InviteError> {
  if (typeof password !== "string" || !password) return "wrongPassword";
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") return "wrongPassword";
    if (error.code === "user_banned") return "contact";
    if (error.status === 429) return "busy";
    throw error;
  }
  if (!owns(data.user, email)) throw new Error("Supabase signed somebody else in");
  return data.user;
}

/** The button. Every step can be done again: the same link goes on from where it stopped. */
export async function openStoreFrom(token: string, input: InviteInput): Promise<InviteAnswer> {
  let refuse = async (error: InviteError): Promise<InviteAnswer> => ({ status: "error", error });
  try {
    const { auth } = await createClient();
    const invite = await findInvite(token);
    if (!invite) {
      // A second tab, or an answer that was lost: their store is there already.
      // Only a link that we sent gets as far as Supabase.
      const ours = (await isInviteLink(String(token))) && (await endedLinks.consume(String(token))).ok;
      const user = ours ? await signedInUser(auth) : null;
      const store = user && (await storeFromInvite(String(token), user.id));
      return store ? { status: "done", subdomain: store.subdomain } : refuse(await noInvite());
    }
    if (!(await canTry(invite))) return refuse("busy");
    const { email } = invite;
    let visitor = await whoIsHere(auth, email);
    refuse = async (error) => ({ status: "error", error, mode: await modeOf(email, visitor) });
    if (visitor.is === "other") return await refuse("other");

    const choice = await checkStoreChoice({ subdomain: String(input?.subdomain ?? ""), phone: String(input?.phone ?? "") });
    if (!choice.ok) return await refuse(choice.error);

    if (visitor.is === "nobody") {
      const ready = await prepareLogin(email, input.password);
      if (ready !== "made" && ready !== "taken_over" && ready !== "exists") return await refuse(ready);
      const user = await signIn(auth, email, input.password);
      if (typeof user === "string") return await refuse(user);
      visitor = { is: "invited", user };
      if (ready === "taken_over") await endOtherSessions(auth, user.id);
    }

    const result = await completeSignup(visitor.user, choice.intent, invite.inviteId, invite.from.kind === "partner" && input.contact === true);
    if (result.success) return { status: "done", subdomain: result.data.subdomain, ...(result.signup && { signup: result.signup }) };
    return await refuse(result.error === "taken" ? "subdomainTaken" : failed("no store", new Error(result.error)));
  } catch (error) {
    return { status: "error", error: failed("not opened", error) };
  }
}

async function step(token: string, work: (invite: OpenInvite, auth: Auth) => Promise<InviteError | null>): Promise<InviteStep> {
  try {
    const invite = await findInvite(token);
    if (!invite) return { error: await noInvite() };
    if (!(await stepsPerAddress.consume(await clientIp())).ok) return { error: "busy" };
    return { error: await work(invite, (await createClient()).auth) };
  } catch (error) {
    return { error: failed("a step failed", error) };
  }
}

/** Ends the session of somebody else, in this browser only. */
export const leaveOther = (token: string): Promise<InviteStep> =>
  step(token, async ({ email }, auth) => {
    if ((await whoIsHere(auth, email)).is !== "other") return null;
    const { error } = await auth.signOut({ scope: "local" });
    if (error) throw error;
    return null;
  });

/** An email to the invited address with the dashboard's link for a new password. */
export const emailPasswordLink = (token: string): Promise<InviteStep> =>
  step(token, async (invite, auth) => {
    if (!(await passwordLinks.consume(invite.inviteId)).ok) return "busy";
    if ((await readInvitedLogin(invite.email))?.state !== "confirmed") return null;
    const { error } = await auth.resetPasswordForEmail(invite.email, { redirectTo: `${DASHBOARD_URL}api/auth/callback?next=${encodeURIComponent("/reset-password")}` });
    if (error?.status === 429) return "busy";
    if (error) throw error;
    return null;
  });

/**
 * Google's address. It comes back to today's sign-up callback, which knows from `from=google` and
 * the hint cookie to open the invite's page again.
 */
export async function googleFor(token: string, locale: string): Promise<InviteStep & { url?: string }> {
  let url: string | undefined;
  const { error } = await step(token, async (invite, auth) => {
    if (!(await canTry(invite))) return "busy";
    if ((await whoIsHere(auth, invite.email)).is === "other") return "other";
    const origin = (await headers()).get("origin");
    const { data, error: refused } = await auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin?.startsWith("http") ? origin : SITE_URL}/api/auth/signup-callback?${GOOGLE_RETURN}`, skipBrowserRedirect: true },
    });
    if (refused || !data.url) throw refused ?? new Error("no address");
    await clearSignupIntentCookie();
    await setSignupHintCookie({ invite: locale === "en" ? "en" : "ar" });
    url = data.url;
    return null;
  });
  return { error, ...(url && { url }) };
}
