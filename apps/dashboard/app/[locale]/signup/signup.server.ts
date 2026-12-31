"use server";

import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { and, db, eq, sellers, sql, stores } from "@workspace/db";
import { REFERRAL_COOKIE, cleanReferralChoice, referralMetadata, type PartnerCodeCheck, type ReferralChoice } from "@workspace/lib/referrals";
import { originMetadata } from "@workspace/lib/sales/origin";
import { storeNameSchema } from "@workspace/lib/stores";
import { checkStoreSubdomain } from "@workspace/lib/stores/server";
import { redirect } from "@/i18n/navigation";
import { withQuery } from "@/lib/auth/after-signup.lib";
import { addIndustryBanners } from "@/lib/stores/industry-banners.server";
import { createClient } from "@/supabase/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { askPartnerCode } from "./partner-code.server";
import { completeSignup } from "./signup-complete.server";
import { signupIndustry } from "./signup-industry.lib";
import { clearSignupIntentCookie, cleanSubdomainPrefill, setSignupPrefillCookie } from "./signup-intent.server";
import {
  emailSignupSchema,
  storeChoiceSchema,
  storeLanguageSchema,
  type SignupErrorKey,
  type SignupResult,
  type StoreChoiceInput,
  type StoreSetupInput,
  type EmailSignupInput,
  type SubdomainCheckResult,
  afterSignupPath,
} from "./signup.dto";
import { getClientIp } from "@workspace/lib/http/client-ip";

/**
 * Minimal seller signup (PLAN.md §6, P2-02 / P2-03). The user id always comes
 * from the Supabase session; the client only sends its choices.
 */

// Shared through Redis when it is on, else per instance (@workspace/redis).
const checkLimiter = createSharedRateLimiter({ name: "signup-subdomain", limit: 60, windowMs: 60_000 });
const signupLimiter = createSharedRateLimiter({ name: "dashboard-signup", limit: 8, windowMs: 10 * 60_000 });

// Placeholder owner for availability checks before an account exists.
const NO_SELLER = "00000000-0000-0000-0000-000000000000";

async function clientKey(): Promise<string> {
  const h = await headers();
  return getClientIp(h) ?? "unknown";
}

async function sessionUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

async function isSeller(userId: string): Promise<boolean> {
  const [row] = await db.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, userId)).limit(1);
  return Boolean(row);
}

function siteUrl(origin: string | null): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || origin || "").replace(/\/$/, "");
}

const fail = (error: SignupErrorKey): SignupResult => ({ status: "error", error });

/** Validates the store choice and that the address is free. */
async function checkChoice(input: StoreChoiceInput, ownerId: string) {
  const parsed = storeChoiceSchema.safeParse(input);
  if (!parsed.success) {
    const phoneBad = parsed.error.issues.some((i) => i.path[0] === "phone");
    return { ok: false as const, error: (phoneBad ? "phoneInvalid" : "invalidSubdomain") as SignupErrorKey };
  }
  const check = await checkStoreSubdomain(ownerId, parsed.data.subdomain);
  if (check.status !== "available") {
    return { ok: false as const, error: (check.status === "taken" ? "subdomainTaken" : "invalidSubdomain") as SignupErrorKey };
  }
  return { ok: true as const, intent: parsed.data };
}

/** Live "is this address free?" check for the signup and create-store forms. */
export async function checkSignupSubdomain(input: string): Promise<SubdomainCheckResult> {
  if (!(await checkLimiter.consume(await clientKey())).ok) return { status: "rateLimited", subdomain: input, suggestions: [] };
  const { user } = await sessionUser();
  return checkStoreSubdomain(user?.id ?? NO_SELLER, String(input ?? "").slice(0, 64));
}

/** The partner code field of the store form. */
export async function checkSignupPartnerCode(code: string): Promise<PartnerCodeCheck> {
  return askPartnerCode(code);
}

/**
 * Step 1, email: only the account (email + password). The store is set up in
 * step 2 on /signup once signed in: right away when Supabase returns a
 * session, else after the confirmation link (the callback finds no seller and
 * no intent and sends the user there).
 */
export async function signUpWithEmail(input: EmailSignupInput, next?: string | null): Promise<SignupResult> {
  if (!(await signupLimiter.consume(await clientKey())).ok) return fail("rateLimited");
  const parsed = emailSignupSchema.safeParse(input);
  if (!parsed.success) return fail("invalidInput");
  const prefill = cleanSubdomainPrefill(parsed.data.subdomain);

  const { supabase } = await sessionUser();
  const origin = (await headers()).get("origin");
  // Keeps the affiliate link (F-37) when the email is confirmed in another browser.
  const cookieStore = await cookies();
  const partner = referralMetadata({ cookie: cookieStore.get(REFERRAL_COOKIE)?.value });
  // And where they came from (F-202d).
  const originMeta = originMetadata((name) => cookieStore.get(name)?.value);
  const meta = { ...(prefill ? { signup_subdomain: prefill } : {}), ...partner, ...originMeta };
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl(origin)}/api/auth/callback?next=${encodeURIComponent(afterSignupPath(next) ?? "/")}`,
      // Pre-fills step 2 even when the email is confirmed in another browser.
      data: Object.keys(meta).length ? meta : undefined,
    },
  });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) return fail("emailTaken");
    if (/rate limit/i.test(error.message)) return fail("rateLimited");
    console.error("[signup] signUp failed", error.message);
    return fail("generic");
  }
  // Supabase hides existing emails behind an empty identities list.
  if (data.user && data.user.identities?.length === 0) return fail("emailTaken");

  await startStoreStep(prefill);
  return data.session ? { status: "account_created" } : { status: "confirm_email" };
}

/** Step 1, Google: one click, no fields. The store is set up in step 2 after the callback. */
export async function startGoogleSignup(subdomain?: string): Promise<SignupResult> {
  if (!(await signupLimiter.consume(await clientKey())).ok) return fail("rateLimited");
  await startStoreStep(cleanSubdomainPrefill(subdomain));
  return { status: "ok" };
}

/**
 * A leftover intent cookie (older one-step signup) is cleared so the callback
 * cannot create a store from it; the marketing-site address, if any, is kept
 * to pre-fill step 2.
 */
async function startStoreStep(prefill: string | null) {
  await clearSignupIntentCookie();
  await setSignupPrefillCookie(prefill);
}

/**
 * Signed-in user without a seller row (after Google, or an existing customer):
 * only the store form (name, address, phone, industry, language). Once the
 * store exists it redirects itself, to what the seller came for (`next`) or to
 * the home and its setup steps (owner, 2026-12-04: no step in between). This
 * action sets cookies, so returning would re-render /signup, which sends a
 * seller to the home without `signup`.
 */
export async function createStoreForCurrentUser(input: StoreSetupInput & ReferralChoice, next?: string | null): Promise<SignupResult> {
  if (!(await signupLimiter.consume(await clientKey())).ok) return fail("rateLimited");
  const { user } = await sessionUser();
  if (!user) return fail("notSignedIn");
  if (await isSeller(user.id)) return fail("alreadySeller");

  const industry = signupIndustry(input);
  if (!industry.ok) return fail(industry.error);
  const brandName = storeNameSchema.safeParse(input.brandName);
  if (!brandName.success) return fail("brandNameInvalid");
  const language = storeLanguageSchema.safeParse(input.defaultLocale);
  if (!language.success) return fail("invalidInput");
  const choice = await checkChoice(input, user.id);
  if (!choice.ok) return fail(choice.error);
  const done = await completeSignup(user, { ...choice.intent, ...cleanReferralChoice(input) }, { name: brandName.data, defaultLocale: language.data, category: industry.category });
  if (!done.success) return fail(done.error === "taken" ? "subdomainTaken" : "generic");
  await setSignupPrefillCookie(null);

  // The same columns Store settings › General fills when an industry is picked, and
  // the specific catalogue pick under that industry (`industryPick`, a catalogue id).
  if (done.data.created && done.data.storeId) {
    await db
      .update(stores)
      .set({
        ...industry.category,
        ...(industry.industryPick && {
          settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || ${JSON.stringify({ industryPick: industry.industryPick })}::jsonb`,
        }),
      })
      .where(and(eq(stores.id, done.data.storeId), eq(stores.sellerId, user.id)));
    // Banners of the store's own trade, after the answer so signup never waits for them (owner, 2026-12-04).
    const { storeId } = done.data;
    after(() => addIndustryBanners(user.id, storeId, industry));
  }
  // `signup` only for a new account: the page it lands on fires Meta's CompleteRegistration once.
  return redirect({
    href: withQuery(afterSignupPath(next) ?? "/", { welcome: "1", signup: done.signup }),
    locale: await getLocale(),
  });
}
