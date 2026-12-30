import { z } from "zod";
import { subdomainFromName } from "../storefront";
import { AFFILIATE_PARAM, parseAffiliateCode } from "./affiliate-link.lib";

export * from "./affiliate-link.lib";

/**
 * A store's own affiliates (0237, ROADMAP.md F-199): the pure rules shared by the dashboard,
 * the storefronts and affiliate.tallaby.com. Edge-safe.
 */

/** Host-only, set by the server when a shopper opens an affiliate's link. */
export const AFFILIATE_COOKIE = "tallaby_aff";

export const AFFILIATE_NAME_MAX = 100;
export const AFFILIATE_PHONE_MAX = 32;
export const AFFILIATE_FIXED_MAX = 1_000_000;
export const AFFILIATE_COOKIE_DAYS_DEFAULT = 30;
export const AFFILIATE_COOKIE_DAYS_MAX = 365;
/** How long a sign-in code for affiliate.tallaby.com works. */
export const AFFILIATE_CODE_MINUTES = 10;
/** Per store: keeps the page one plain list. */
export const AFFILIATES_MAX = 200;

const DAY_MS = 86_400_000;

export type CommissionType = "percent" | "fixed";

/** "سارة أحمد" → "sara-ahmd-x7k2". `suffix` keeps it unique and hard to mistype into another one. */
export function affiliateCodeFrom(name: string, suffix: string): string {
  const base = subdomainFromName(name).slice(0, 24).replace(/-+$/, "");
  return base ? `${base}-${suffix}` : `aff-${suffix}`;
}

export function affiliateLink(storeOrigin: string, code: string): string {
  return `${storeOrigin}/?${AFFILIATE_PARAM}=${code}`;
}

/** The link a shopper last opened, and when. */
export type AffiliateVisit = { code: string; at: number };

export function encodeAffiliateCookie({ code, at }: AffiliateVisit): string {
  return `${code}.${Math.floor(at / 1000)}`;
}

export function decodeAffiliateCookie(value: string | null | undefined): AffiliateVisit | null {
  const match = /^([a-z0-9-]{3,40})\.(\d{10})$/.exec(value ?? "");
  const code = match && parseAffiliateCode(match[1]);
  return code ? { code, at: Number(match[2]) * 1000 } : null;
}

/** The server checks the days again: a shopper can keep a cookie longer than it was given. */
export function isVisitInTime(visit: AffiliateVisit, cookieDays: number, now: number): boolean {
  return visit.at <= now + 60_000 && now - visit.at <= cookieDays * DAY_MS;
}

/** Opening the same link again within a day is the same visit. */
export function isSameVisit(previous: AffiliateVisit | null, code: string, now: number): boolean {
  return previous?.code === code && now - previous.at < DAY_MS;
}

/** The last 9 digits: "+20 100…", "0100…" and "100…" are one phone, in every country we sell in. */
export function phoneKey(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : null;
}

/** Commission in one currency, in piastres. `owed` is below zero when a paid order came back. */
export type AffiliateMoney = { currency: string; pending: number; earned: number; paid: number; owed: number };

type Tally = { currency: string; piastres: number };

/** One line per currency, the biggest debt first. */
export function affiliateMoney(orders: readonly (Tally & { state: AffiliateOrderState })[], payouts: readonly Tally[]): AffiliateMoney[] {
  const byCurrency = new Map<string, AffiliateMoney>();
  const line = (currency: string) => {
    const found = byCurrency.get(currency) ?? { currency, pending: 0, earned: 0, paid: 0, owed: 0 };
    byCurrency.set(currency, found);
    return found;
  };
  for (const { currency, state, piastres } of orders) if (state !== "cancelled") line(currency)[state] += piastres;
  for (const { currency, piastres } of payouts) line(currency).paid += piastres;
  return [...byCurrency.values()].map((m) => ({ ...m, owed: m.earned - m.paid })).sort((a, b) => b.owed - a.owed);
}

/** Earned once delivered; cancelled when the order is cancelled, returned or refunded. */
export type AffiliateOrderState = "pending" | "earned" | "cancelled";

const twoDecimals = (value: number) => Math.round(value * 100) / 100;

/** Each message is a key of `affiliates.errors`. */
export const affiliateInputSchema = z
  .object({
    name: z.string("name").trim().min(1, "name").max(AFFILIATE_NAME_MAX, "name"),
    email: z.string("email").trim().toLowerCase().max(320, "email").pipe(z.email("email")),
    phone: z
      .string("phone")
      .trim()
      .max(AFFILIATE_PHONE_MAX, "phone")
      .regex(/^\+?[\d\s()-]*$/, "phone")
      .nullish()
      .transform((phone) => phone || null),
    commissionType: z.enum(["percent", "fixed"], "commission"),
    commissionValue: z.number("commission").transform(twoDecimals).pipe(z.number().min(0.01, "commission").max(AFFILIATE_FIXED_MAX, "commission")),
    cookieDays: z.int("cookieDays").min(1, "cookieDays").max(AFFILIATE_COOKIE_DAYS_MAX, "cookieDays"),
    active: z.boolean(),
  })
  .refine((input) => input.commissionType !== "percent" || input.commissionValue <= 100, { path: ["commissionValue"], message: "commission" });

export type AffiliateInput = z.infer<typeof affiliateInputSchema>;
