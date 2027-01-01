/**
 * Pure rules for the Tallaby affiliate program (ROADMAP.md F-37, 0117).
 * No DB imports, safe on the client.
 *
 * A seller shares `tallaby.com/?ref=<code>`. Since 2026-12-29 (owner) the
 * referrer earns 20 % of everything a seller who signed up through it pays
 * Tallaby, for one year from that sign-up. All of a seller's money comes in as
 * a store-wallet top-up (a plan bought on the payment page is one too) and
 * plans, fees and packs are then taken from the wallet, so the 20 % is worked
 * out on each succeeded top-up and never again on what the wallet spends.
 * The program before it, EGP 100 once per seller (0168), stays in code behind
 * `REFERRAL_PROGRAM` and earns nothing while it is off. Paid in cash by an
 * admin. Its own ledger: no wallet balance ever changes.
 * Money is integer piastres (EGP) here, and US cents only for history; the DB stores numeric(10,2).
 */
import { z } from "zod";
import { REFERRAL_QUALIFYING_TOP_UP_PIASTRES } from "../billing/egp-prices.lib";

// Self-contained (no ../fulfillment import): the proxies bundle this file.
const EG_MOBILE_RE = /^01[0125][0-9]{8}$/;

/** `+20 101 234 5678` / `0101-234-5678` → `01012345678` (same rule as sellers/signup.lib). */
export function normalizeEgyptianPhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+20")) return `0${digits.slice(3)}`;
  if (digits.startsWith("0020")) return `0${digits.slice(4)}`;
  return digits;
}

export type ReferralProgram = "percent" | "signup_bonus";
/**
 * The live program (owner, 2026-12-29): `percent`. `signup_bonus` (2026-11-12
 * to 2026-12-29) paid EGP 100 once per referred seller.
 */
export const REFERRAL_PROGRAM: ReferralProgram = "percent";

/** The referrer's share of each succeeded top-up (owner, 2026-12-29), unless an admin gave them their own (../partners/terms.server). */
export const REFERRAL_RATE_PERCENT = 20;
/** How long a referred seller's payments earn, counted from their sign-up: one year, with the same exception. */
export const REFERRAL_EARN_MONTHS = 12;
/** The switched-off bonus: EGP 100 per referred seller account, once (owner, 2026-11-12). */
export const REFERRAL_SIGNUP_BONUS_PIASTRES = 10_000;
/** EGP 500, the smallest withdrawal (owner, 2026-10-29). No referral count is needed since 2026-11-12. */
export const REFERRAL_MIN_PAYOUT_PIASTRES = 50_000;

export const REFERRAL_COOKIE = "tallaby_ref";
/** 60 days, in seconds. */
export const REFERRAL_COOKIE_MAX_AGE = 60 * 24 * 60 * 60;

/** 7 characters without the look-alikes I, O, 0 and 1. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REFERRAL_CODE_RE = /^[A-HJ-NP-Z2-9]{7}$/;

export function toPiastres(amount: string | number): number {
  return Math.round(Number(amount) * 100);
}

export function fromPiastres(piastres: number): string {
  const sign = piastres < 0 ? "-" : "";
  const abs = Math.abs(piastres);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** A whole percentage of a top-up, rounded down to the piastre. */
export function commissionPiastres(topUpAmount: string, percent: number = REFERRAL_RATE_PERCENT): number {
  return Math.floor((toPiastres(topUpAmount) * percent) / 100);
}

/** The whole percentage a saved commission was worked out with: top-ups are far above EGP 1, so the rounding can't hide it. */
export function commissionPercent(topUpAmount: string, commission: string): number {
  return Math.round((toPiastres(commission) * 100) / toPiastres(topUpAmount));
}

/**
 * Earned (not reversed) minus payouts that are requested or paid. A rejected
 * payout drops out, so its money comes back; a reversal after a payout can go
 * negative, and later commissions pay it off first.
 */
export function availablePiastres(input: { earned: number; requestedOrPaid: number }): number {
  return input.earned - input.requestedOrPaid;
}

/**
 * Succeeded top-ups in piastres: the EGP credited, plus top-ups credited in USD
 * from before the EGP conversion at `billing_settings.egp_conversion_rate`. Null
 * when USD credits exist but there is no rate to measure them, so no bonus is guessed.
 */
export function topUpsPiastres(input: { usdCredited: string; egpCredited: string; rate: number | string | null | undefined }): number | null {
  const egp = toPiastres(input.egpCredited);
  const usdCents = toPiastres(input.usdCredited);
  if (usdCents === 0) return egp;
  const rate = input.rate == null ? Number.NaN : Number(input.rate);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  // cents x rate = piastres, rounded up to a whole piastre (same rule as legacyUsdCentsToPiastres; kept inline so this file stays self-contained).
  return egp + Math.ceil((usdCents * Math.round(rate * 10_000)) / 10_000);
}

/** Whether this top-up takes the seller's total from below EGP 200 to EGP 200 or more. */
export function signupBonusCrossed(input: { beforePiastres: number; thisPiastres: number }): boolean {
  return (
    input.beforePiastres < REFERRAL_QUALIFYING_TOP_UP_PIASTRES &&
    input.beforePiastres + input.thisPiastres >= REFERRAL_QUALIFYING_TOP_UP_PIASTRES
  );
}

/** Why a withdrawal is blocked. The 10 referrals + 10 stores unlock ended on 2026-11-12 (owner). */
export type WithdrawBlockReason = "suspended" | "open_request" | "below_minimum";

export function withdrawBlockReason(input: {
  available: number;
  hasOpenRequest: boolean;
  sellerStatus: string;
}): WithdrawBlockReason | null {
  if (input.sellerStatus !== "approved") return "suspended";
  if (input.hasOpenRequest) return "open_request";
  if (input.available < REFERRAL_MIN_PAYOUT_PIASTRES) return "below_minimum";
  return null;
}

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  return REFERRAL_CODE_RE.test(code) ? code : null;
}

export function generateReferralCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < 7; i++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

/** Of a link's source name, such as `instagram` (F-202d). */
export const LINK_SOURCE_MAX = 30;

/** The name a partner gave a link: lower case letters with their marks («مُعلّم»), digits and dashes. Null when nothing is left. */
export function cleanLinkSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // First the invisible marks of emoji and the ones that draw a box or circle around a character: "1️⃣" is 1, "™️" is tm.
  const text = raw.replace(/[\uFE0E\uFE0F\p{Me}]/gu, "").slice(0, 200).normalize("NFKC").toLowerCase();
  // Then the marks that are on no letter.
  const name = text.replace(/(^|[^\p{L}\p{N}\p{M}])\p{M}+/gu, "$1").replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-/, "");
  return [...name].slice(0, LINK_SOURCE_MAX).join("").replace(/-$/, "") || null;
}

export type SavedLink = { code: string; source: string | null };

/** What `tallaby_ref` holds, and `signup_ref` at an email sign-up: `CODE`, or `CODE.source` when the link had a name. */
export function parseReferralCookie(raw: unknown): SavedLink | null {
  if (typeof raw !== "string") return null;
  const [first, ...rest] = raw.split(".");
  const code = normalizeReferralCode(first);
  return code ? { code, source: cleanLinkSource(rest.join(".")) } : null;
}

const savedLinkValue = ({ code, source }: SavedLink) => (source ? `${code}.${source}` : code);

/** The code (and the link's source, `?l=`) the proxy should store, or null. The first valid link wins. */
export function referralCookieToSet(searchRef: string | null | undefined, existingCookie: string | null | undefined, searchSource?: string | null): string | null {
  const code = normalizeReferralCode(searchRef);
  if (!code) return null;
  if (parseReferralCookie(existingCookie)) return null;
  return savedLinkValue({ code, source: cleanLinkSource(searchSource) });
}

/** Stands for typed text that no code can be. It isn't a code itself. */
const WRONG_CODE = "WRONG";

/**
 * What came from the code field: `""` when it was emptied, undefined when nobody touched it.
 * Else 1 to 40 letters and digits, so it can be saved anywhere. Not checked yet.
 */
export function cleanTypedCode(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{0,40}$/.test(code) ? code : WRONG_CODE;
}

/** What a sign-up form learns about a typed code, a partner's or an employee's. `unchecked`: over the limit, or we couldn't ask. */
export type PartnerCodeCheck = "known" | "unknown" | "unchecked";

/** The two fields of a sign-up form about a partner, as its server action keeps them. Both optional. */
export type ReferralChoice = {
  /** The code field: `""` when they emptied it, absent when they never touched it. */
  partnerCode?: string;
  /** The code beside the ticked contact box; `""` when the box is off. */
  contactCode?: string;
};

/** Cleans, never refuses: nothing in these fields may stop a sign-up. */
export function cleanReferralChoice(raw: unknown): ReferralChoice {
  const { partnerCode, contactCode } = (raw ?? {}) as Record<string, unknown>;
  const code = cleanTypedCode(partnerCode);
  return { ...(code !== undefined && { partnerCode: code }), ...(typeof contactCode === "string" && { contactCode: normalizeReferralCode(contactCode) ?? "" }) };
}

/** What a sign-up says about who brought them. `resolveSignupReferrer` decides who gets the merchant. */
export type SignupReferral = {
  /** From the code field, the last one first, not checked. `""`: it was emptied. */
  typedCodes: string[];
  /** The saved link's code, or null. */
  referralCode: string | null;
  /** The saved link's source name. */
  referralSource: string | null;
  /** The merchant lets the partner of this code, or the one who sent this invite, see their phone number. */
  contact?: { code: string } | { inviteId: string };
};

/** Everything here comes from a browser, or from an account's `user_metadata`. */
type SignupChoices = {
  /** The code field, this time. */
  typed?: unknown;
  /** The code beside the ticked contact box, this time. */
  contactCode?: unknown;
  /** `signup_ref`, `signup_code` and `signup_contact` of an email sign-up, which may be confirmed in another browser. */
  metadata?: Record<string, unknown> | null;
  /** `tallaby_ref`. */
  cookie?: string | null;
};

/**
 * Everything a sign-up knows about who brought them: what was typed now, then before an email
 * was confirmed, and the saved link (this browser's, else the one the account remembers).
 */
export function signupReferral({ typed, contactCode, metadata, cookie }: SignupChoices): SignupReferral {
  const link = parseReferralCookie(cookie) ?? parseReferralCookie(metadata?.signup_ref);
  const codes = [cleanTypedCode(typed), cleanTypedCode(metadata?.signup_code)].filter((code) => code !== undefined);
  const yes = normalizeReferralCode(contactCode ?? metadata?.signup_contact);
  return { typedCodes: [...new Set(codes)], referralCode: link?.code ?? null, referralSource: link?.source ?? null, ...(yes && { contact: { code: yes } }) };
}

/** The same choices for an email sign-up's `user_metadata`, so another browser can confirm it. Only what there is. */
export function referralMetadata({ typed, contactCode, cookie }: Omit<SignupChoices, "metadata">): { signup_ref?: string; signup_code?: string; signup_contact?: string } {
  const link = parseReferralCookie(cookie);
  const field = cleanTypedCode(typed);
  const yes = normalizeReferralCode(contactCode);
  return { ...(link && { signup_ref: savedLinkValue(link) }), ...(field !== undefined && { signup_code: field }), ...(yes && { signup_contact: yes }) };
}

/** For `updateUser` once the choices are with the account, or every session would carry them. Empty when there were none. */
export function clearedReferralMetadata(metadata: Record<string, unknown> | null | undefined): { signup_code?: null; signup_contact?: null } {
  return { ...(metadata?.signup_code != null && { signup_code: null }), ...(metadata?.signup_contact != null && { signup_contact: null }) };
}

/**
 * Cookie options for `tallaby_ref`. `domain` (REFERRAL_COOKIE_DOMAIN, e.g.
 * `.tallaby.com`) shares it between tallaby.com and dashboard.tallaby.com;
 * unset means host-only (local development).
 */
export function referralCookieOptions(domain?: string | null) {
  return {
    path: "/",
    maxAge: REFERRAL_COOKIE_MAX_AGE,
    sameSite: "lax" as const,
    httpOnly: true,
    secure: Boolean(domain),
    ...(domain ? { domain } : {}),
  };
}

export function referralShareUrl(code: string, base = "https://tallaby.com"): string {
  return `${base.replace(/\/$/, "")}/?ref=${encodeURIComponent(code)}`;
}

/** The link partners share, `/go/<code>` on their own site (`partnersOrigin()`). `source` names it. */
export function partnerLinkUrl(code: string, source: string | null, base: string): string {
  const name = cleanLinkSource(source);
  return `${base.replace(/\/$/, "")}/go/${encodeURIComponent(code)}${name ? `?l=${encodeURIComponent(name)}` : ""}`;
}

const holderName = z.string().trim().min(2).max(100);

export const payoutRequestSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("bank"),
    holderName,
    bankName: z.string().trim().min(2).max(100),
    accountNumber: z
      .string()
      .transform((s) => s.replace(/\s+/g, "").toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{6,34}$/)),
  }),
  z.object({
    method: z.literal("vodafone_cash"),
    holderName,
    phone: z.string().transform(normalizeEgyptianPhone).pipe(z.string().regex(EG_MOBILE_RE)),
  }),
]);
export type PayoutDestination = z.output<typeof payoutRequestSchema>;
export type PayoutMethod = PayoutDestination["method"];

export function maskDestination(d: PayoutDestination): string {
  if (d.method === "vodafone_cash") return `${"•".repeat(Math.max(d.phone.length - 4, 0))}${d.phone.slice(-4)}`;
  return `${d.bankName} •••• ${d.accountNumber.slice(-4)}`;
}
