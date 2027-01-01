/**
 * Requests for merchants and the other cases an admin decides (ROADMAP.md F-202d, 0261):
 * what both sites need to know of them. Pure, safe on the client.
 */
import { z } from "zod";
import { hostnameOf, storeRootDomain, storefrontRootDomain } from "../storefront";
import { longText, plain } from "./input.lib";
import { emailKey } from "./leads/leads.lib";

export const REQUESTS_A_DAY = 10;
export const REQUESTS_PAGE_SIZE = 20;
/** The texts of a request are emptied this long after its decision, as those of an invite are after its end. */
export const REQUEST_DETAILS_DAYS = 90;
export const REQUEST_MERCHANT_MAX = 300;
export const REQUEST_REASON_MAX = 1000;

export const requestSchema = z.strictObject({
  merchant: z.string().max(500).transform(plain).pipe(z.string().min(3).max(REQUEST_MERCHANT_MAX)),
  reason: longText(REQUEST_REASON_MAX).pipe(z.string().min(3)),
});
export type RequestInput = z.input<typeof requestSchema>;

/** A request as the employee who made it sees it: what they typed, and the answer. Never anything that was found. */
export type MyRequest = {
  id: string;
  merchant: string;
  reason: string;
  askedAt: string;
  state: "asked" | "given" | "refused";
  decidedAt: string | null;
  /** What the admin wrote for them; only of a refused one. */
  answer: string | null;
};

/**
 * The email, or else the store's address, in what somebody typed: `https://Hoda.tallaby.com/x`
 * and `hoda` give `hoda`, a store's own domain gives the domain. Only reads the text. Null:
 * there is none in it.
 */
export function merchantKey(typed: string): string | null {
  const words = plain(typed).toLowerCase().split(/[\s,;<>()"'،؛]+/).filter(Boolean);
  for (const word of words) {
    const email = emailKey(word);
    if (email) return email;
  }
  const hosts = words.map(hostOf).filter((host) => host !== null);
  const host = hosts.find((name) => name.includes(".")) ?? (words.length === 1 ? hosts[0] : undefined);
  if (!host) return null;
  for (const root of [storeRootDomain(), storefrontRootDomain()].map(hostnameOf)) {
    if (host === root) return null;
    if (host.endsWith(`.${root}`)) return host.slice(0, -(root.length + 1));
  }
  return host;
}

function hostOf(word: string): string | null {
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//.test(word) ? word : `https://${word}`);
    const host = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
    return /^[a-z\d]([a-z\d.-]*[a-z\d])?$/.test(host) && /[a-z]/.test(host) ? host : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------- cases */

/**
 * What an admin decides: a partner won a merchant an employee had a claim to; a merchant has
 * the phone of an employee's lead; an employee asks for a merchant; somebody left, and a
 * merchant of theirs hasn't paid yet.
 */
export const CASE_KINDS = ["conflict", "phone_match", "request", "left"] as const;
export type CaseKind = (typeof CASE_KINDS)[number];
export const CASES_PAGE_SIZE = 20;
