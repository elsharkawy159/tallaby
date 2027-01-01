/**
 * Requests for merchants and the other cases an admin decides (ROADMAP.md F-202d, 0261):
 * what both sites need to know of them. Pure, safe on the client.
 */
import { z } from "zod";
import { hostnameOf, storeRootDomain, storefrontRootDomain } from "../storefront";
import { atLeast, longText, plain } from "./input.lib";
import { emailKey, phoneKey } from "./leads/leads.lib";

export const REQUESTS_A_DAY = 10;
export const REQUESTS_PAGE_SIZE = 20;
/** A request leaves the employee's list, and its texts are emptied, this long after its decision. */
export const REQUEST_DETAILS_DAYS = 90;
/** One nobody decided ends this long after it was asked (ruling L-34). */
export const REQUEST_OPEN_DAYS = 180;
export const REQUEST_MERCHANT_MAX = 300;
export const REQUEST_REASON_MAX = 1000;

/** Checked by its shape alone, so the answer can't tell whether there is such a merchant. */
export const requestSchema = z.strictObject({
  merchant: z.string().max(500).transform(plain).pipe(z.string().max(REQUEST_MERCHANT_MAX).refine((text) => merchantKey(text) !== null)),
  reason: longText(REQUEST_REASON_MAX).pipe(z.string().refine(atLeast(3))),
});
export type RequestInput = z.input<typeof requestSchema>;

/**
 * A request as the employee who made it sees it. Nothing of what they typed: it is emptied when
 * the merchant deletes their account, which would say that they had one (ruling L-33).
 */
export type MyRequest = {
  id: string;
  askedAt: string;
  /** `closed`: nobody decided in time. */
  state: "asked" | "given" | "refused" | "closed";
  /** What the admin wrote for them; only of a refused one. */
  answer: string | null;
};

/** What is between two words: no email, address or link has one of these. */
const BETWEEN = "\\s,;<>()\"'،؛";

/**
 * The email, else the first phone, else the store's address in what somebody typed:
 * `https://Hoda.tallaby.com/x` gives `hoda`, a store's own domain gives the domain, and
 * `010 1234 5678` gives `201012345678`. An address comes last: "Mr.Ahmed" looks like one too.
 * Only reads the text. Null: there is none in it, as in a name. Tallaby's own address is none.
 */
export function merchantKey(typed: string): string | null {
  const text = plain(typed).toLowerCase();
  const words = text.split(new RegExp(`[${BETWEEN}]+`)).filter(Boolean);
  for (const word of words) {
    const email = emailKey(word);
    if (email) return email;
  }
  // Digits in a link are a product's or an order's, but WhatsApp's are a phone.
  const phone = phoneIn(text.replace(new RegExp(`[^${BETWEEN}]+`, "g"), (word) => (addressIn(word) ? `|${whatsAppIn(word) ?? ""}|` : word)));
  if (phone) return phone;
  const roots = [storeRootDomain(), storefrontRootDomain()].map(hostnameOf);
  const host = words.map(addressIn).find((name) => name && !roots.includes(name));
  if (!host) return null;
  const root = roots.find((one) => host.endsWith(`.${one}`));
  return root ? host.slice(0, -(root.length + 1)) : host;
}

/** The first phone. Two with only a space between look like one long number. */
function phoneIn(text: string): string | null {
  for (const [run] of text.matchAll(/[+(]?\p{Nd}[\p{Nd}\s().+-]*\p{Nd}/gu)) {
    const key = phoneKey(run) ?? firstOfSeveral(run);
    if (key) return key;
  }
  return null;
}

/** Only when a phone follows it: "01012345678 9" is a mistake, not a phone and a 9. */
function firstOfSeveral(run: string): string | null {
  const phones = (text: string) => [...text.matchAll(/\s+|$/g)].map(({ index }) => ({ key: phoneKey(text.slice(0, index)), rest: text.slice(index).replace(/^[\s).-]+/, "") })).filter(({ key }) => key);
  return phones(run).find(({ rest }) => phones(rest).length)?.key ?? null;
}

/** The phone of a link to a chat: `wa.me/201012345678`. It always has its country's code there. */
const whatsAppIn = (word: string) => {
  const digits = /^(?:https?:\/\/)?(?:www\.)?(?:wa\.me\/|(?:api|web)\.whatsapp\.com\/send\/?\?(?:.*&)?phone=)(?:\+|%2b)?(\d+)/.exec(word)?.[1];
  return digits && `+${digits}`;
};

/** The host of a word with a dot in it, or null. Nothing ends in digits there: "Mr.Ahmed-01012345678" is a name and a phone. */
const addressIn = (word: string) => {
  const host = hostOf(word);
  return host && /\.(?:[a-z]+|xn--[a-z\d-]+)$/.test(host) ? host : null;
};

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
