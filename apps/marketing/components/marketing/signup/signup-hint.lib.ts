import { cleanReferralChoice, type ReferralChoice } from "@workspace/lib/referrals";

/**
 * Marketing-site only: hints that ride along a signup but never decide
 * anything. `subdomain` is the store address typed before a Google signup
 * without a valid phone (no full intent), pre-filled on the dashboard's store
 * step, which checks it live and on submit like a typed one. `plan: "pro"` or
 * `"basic"` (a paid plan's button) only sends the new seller to the dashboard's Plans page;
 * the upgrade itself is the seller's own click there. `invite` (F-202d) brings
 * somebody who left an invite's page for Google back to it, in its language: the
 * invite's token waits in the tab, never here. A partner's code typed before Google
 * (F-202d) goes into the account for the dashboard's store step. All are untrusted and cleaned on
 * every read.
 */
export type SignupPlanHint = "pro" | "basic";
export type SignupHint = { subdomain?: string; plan?: SignupPlanHint; invite?: "ar" | "en" } & ReferralChoice;

export function cleanPlanHint(value: unknown): SignupPlanHint | undefined {
  return value === "pro" || value === "basic" ? value : undefined;
}

/** Same cleaning as the dashboard's `cleanSubdomainPrefill`. */
export function cleanSubdomainHint(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32) || undefined;
}

export function cleanSignupHint(value: unknown): SignupHint | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const subdomain = cleanSubdomainHint(raw.subdomain);
  const plan = cleanPlanHint(raw.plan);
  const invite = raw.invite === "ar" || raw.invite === "en" ? raw.invite : undefined;
  const referral = cleanReferralChoice(raw);
  if (!subdomain && !plan && !invite && referral.partnerCode === undefined && !referral.contactCode) return null;
  return { ...(subdomain ? { subdomain } : {}), ...(plan ? { plan } : {}), ...(invite ? { invite } : {}), ...referral };
}

/** Marks Google's return to an invite, so that an ordinary sign-up's link never takes that way. */
export const GOOGLE_RETURN = "from=google";

/** The page that takes them back to their invite. `unfinished`: they aren't signed in, and it says so. */
export const inviteBackPath = (locale: "ar" | "en", unfinished: boolean) => `${locale === "ar" ? "" : "/en"}/invite/back${unfinished ? "?google=unfinished" : ""}`;

/**
 * Where the marketing callback sends a signed-in user who still needs the
 * store step (`${DASHBOARD_URL}signup?…`), or a new seller who came for a paid plan.
 */
export const PRO_PLAN_PATH = "/settings/plan";

export function dashboardSignupQuery(hint: SignupHint | null): string {
  const params = new URLSearchParams();
  if (hint?.subdomain) params.set("subdomain", hint.subdomain);
  if (hint?.plan) params.set("next", PRO_PLAN_PATH);
  const query = params.toString();
  return query ? `?${query}` : "";
}
