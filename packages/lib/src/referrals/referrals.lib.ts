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

/** The referrer's share of each succeeded top-up (owner, 2026-12-29). */
export const REFERRAL_RATE_PERCENT = 20;
/** How long a referred seller's payments earn, counted from their sign-up: one year. */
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

/** 20 % of a top-up, rounded down to the piastre. */
export function commissionPiastres(topUpAmount: string): number {
  return Math.floor((toPiastres(topUpAmount) * REFERRAL_RATE_PERCENT) / 100);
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

/** The code the proxy should store, or null. The first valid link wins. */
export function referralCookieToSet(searchRef: string | null | undefined, existingCookie: string | null | undefined): string | null {
  const code = normalizeReferralCode(searchRef);
  if (!code) return null;
  if (normalizeReferralCode(existingCookie)) return null;
  return code;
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
