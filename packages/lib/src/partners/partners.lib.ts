/**
 * Pure rules of Tallaby Partners (ROADMAP.md F-202a): a merchant's stage, the
 * earning time, the ID check, joining and withdrawals. No DB imports, safe on
 * the client. Money is integer piastres.
 */
import { z } from "zod";

import { payoutRequestSchema, REFERRAL_EARN_MONTHS, REFERRAL_MIN_PAYOUT_PIASTRES, REFERRAL_RATE_PERCENT } from "../referrals/referrals.lib";
import { asciiDigits, holderMatchesLegalName, normalizeTallabyPayPhone } from "../tallaby-pay/payouts.lib";

export const PARTNER_TERMS_VERSION = "2026-12-30";

const DAY_MS = 86_400_000;
/** A merchant who paid within this many days is still active. */
const ACTIVE_DAYS = 60;
const FOLLOW_UP_BEFORE_TRIAL_END_DAYS = 5;
const FOLLOW_UP_AFTER_TRIAL_END_DAYS = 30;

export type MerchantStage = "on_trial" | "trial_ended" | "active" | "quiet";

/** Only payments count: a plan given without one never makes a merchant active. */
export function merchantStage(m: {
  now: Date;
  trialEndsAt: Date;
  lastPaidAt: Date | null;
  plan: string;
  planExpiresAt: Date | null;
}): MerchantStage {
  const now = m.now.getTime();
  if (!m.lastPaidAt) return m.trialEndsAt.getTime() > now ? "on_trial" : "trial_ended";
  const paidPlan = m.plan !== "free" && m.planExpiresAt !== null && m.planExpiresAt.getTime() > now;
  return paidPlan || now - m.lastPaidAt.getTime() <= ACTIVE_DAYS * DAY_MS ? "active" : "quiet";
}

/** Calendar months in UTC, ending on the month's last day when the start day is past it, as Postgres adds them. */
function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  if (result.getUTCDate() !== date.getUTCDate()) result.setUTCDate(0);
  return result;
}

/** What a partner earns: a whole percentage of each payment, for so many months from the merchant's sign-up. */
export type PartnerTerms = { percent: number; months: number };
export const DEFAULT_PARTNER_TERMS: PartnerTerms = { percent: REFERRAL_RATE_PERCENT, months: REFERRAL_EARN_MONTHS };
export const PARTNER_PERCENT_MAX = 100;
export const PARTNER_MONTHS_MAX = 120;
export const PARTNER_TERMS_NOTE_MIN = 3;
export const PARTNER_TERMS_NOTE_MAX = 500;
/** `new`: merchants who sign up from now on. `all`: the current ones too, for their payments from now on. */
export type TermsAppliesTo = "new" | "all";

/** For which merchants the admin approved rewarding the partner beside an employee: the `rewardKey` they were shown. None: nothing was asked. */
export const rewardBothSchema = z.string().max(100).nullable().default(null);

/** A change an admin asks about, and one they save: `id` is the form's, so the same form is never saved twice. */
export const termsPreviewSchema = z.object({
  partnerId: z.uuid(),
  percent: z.int().min(1).max(PARTNER_PERCENT_MAX),
  months: z.int().min(1).max(PARTNER_MONTHS_MAX),
  appliesTo: z.enum(["new", "all"]),
});
export const termsChangeSchema = termsPreviewSchema.extend({
  id: z.uuid(),
  note: z.string().trim().min(PARTNER_TERMS_NOTE_MIN).max(PARTNER_TERMS_NOTE_MAX),
  rewardBoth: rewardBothSchema,
});

/** Days in which the merchant's payments still earn; 0 once their months ended. */
export function earningDaysLeft(signedUpAt: Date, now: Date, months: number = REFERRAL_EARN_MONTHS): number {
  const left = addMonths(signedUpAt, months).getTime() - now.getTime();
  return Math.max(0, Math.ceil(left / DAY_MS));
}

/** Whether the partner should get in touch with this merchant now. */
export function needsFollowUp(m: { stage: MerchantStage; trialEndsAt: Date; earningDaysLeft: number; now: Date }): boolean {
  const toTrialEnd = m.trialEndsAt.getTime() - m.now.getTime();
  switch (m.stage) {
    case "on_trial":
      return toTrialEnd <= FOLLOW_UP_BEFORE_TRIAL_END_DAYS * DAY_MS;
    case "trial_ended":
      return -toTrialEnd <= FOLLOW_UP_AFTER_TRIAL_END_DAYS * DAY_MS;
    case "quiet":
      return m.earningDaysLeft > 0;
    case "active":
      return false;
  }
}

export type PartnerStatus = "active" | "suspended" | "closed";
export type IdentityState = "missing" | "submitted" | "rejected" | "verified";
export type PartnerWithdrawBlock =
  | "suspended"
  | "open_request"
  | "below_minimum"
  | "id_required"
  | "id_pending"
  | "id_rejected"
  | "name_mismatch";

/**
 * Why a withdrawal is blocked, or null. `sellerStatus` is null for a partner
 * with no store. A null `holderName` skips the name check: the page asks before
 * the form is filled in.
 */
export function partnerWithdrawBlock(i: {
  partnerStatus: PartnerStatus;
  sellerStatus: string | null;
  /** Piastres. */
  available: number;
  hasOpenRequest: boolean;
  identityRequired: boolean;
  paidBefore: boolean;
  identity: { state: IdentityState; legalName: string | null };
  holderName: string | null;
}): PartnerWithdrawBlock | null {
  if (i.partnerStatus !== "active" || (i.sellerStatus !== null && i.sellerStatus !== "approved")) return "suspended";
  if (i.hasOpenRequest) return "open_request";
  if (i.available < REFERRAL_MIN_PAYOUT_PIASTRES) return "below_minimum";

  const { state, legalName } = i.identity;
  if (i.identityRequired && !i.paidBefore) {
    if (state === "missing") return "id_required";
    if (state === "submitted") return "id_pending";
    if (state === "rejected") return "id_rejected";
  }
  // Once the check is on, a checked name binds every later account, paid before or not. Before that nobody is refused.
  if (i.identityRequired && state === "verified" && i.holderName !== null && !holderMatchesLegalName(i.holderName, legalName ?? "")) {
    return "name_mismatch";
  }
  return null;
}

const typedNumber = (value: unknown) => (typeof value === "string" ? asciiDigits(value).replace(/[\p{Cf}-]+/gu, "") : value);

/** `payoutRequestSchema` for a number typed in Arabic digits, or pasted with marks and dashes. */
export const partnerPayoutSchema = z.preprocess((input) => {
  if (typeof input !== "object" || input === null) return input;
  const { accountNumber, phone } = input as Record<string, unknown>;
  return { ...input, accountNumber: typedNumber(accountNumber), phone: typedNumber(phone) };
}, payoutRequestSchema);

// Text pasted from WhatsApp carries invisible format characters. U+200C stays inside names: Persian words use it.
const cleanName = (s: string) =>
  s
    .replace(/(?!\u200C)\p{Cf}/gu, "")
    .replace(/^[\s\u200C]+|[\s\u200C]+$/g, "")
    .replace(/\s+/g, " ");

export const identitySchema = z
  .object({
    legalName: z.string().transform(cleanName).pipe(z.string().min(2).max(200)),
    idType: z.enum(["national_id", "passport"]),
    idNumber: z
      .string()
      .max(80)
      .transform((s) => asciiDigits(s).replace(/[\s\p{Cf}-]+/gu, "").toUpperCase()),
  })
  .superRefine((v, ctx) => {
    const format = v.idType === "national_id" ? /^[0-9]{14}$/ : /^[A-Z0-9]{6,20}$/;
    if (!format.test(v.idNumber)) ctx.addIssue({ code: "custom", path: ["idNumber"], message: "invalid id number" });
  });
export type IdentityInput = z.output<typeof identitySchema>;

export function maskIdNumber(value: string): string {
  return `••••${value.slice(-4)}`;
}

/** A partner may live abroad: an Egyptian mobile (saved as `01…`) or `+` and 8 to 15 digits. */
const PARTNER_PHONE_RE = /^(01[0125][0-9]{8}|\+[1-9][0-9]{7,14})$/;

export const joinSchema = z.object({
  name: z.string().transform(cleanName).pipe(z.string().min(1).max(100)),
  phone: z.string().max(40).transform(normalizeTallabyPayPhone).pipe(z.string().regex(PARTNER_PHONE_RE)),
  acceptTerms: z.literal(true),
});
