/**
 * Admin › Seller notifications, "One seller": find a seller by business or
 * store name, Tallaby subdomain or custom domain (owner request 2026-12-09,
 * ROADMAP.md F-102d). Pure: turns what the admin typed or pasted into the
 * terms the server matches (`seller-search.server.ts`).
 */

/** Shortest search the server runs. */
export const SELLER_SEARCH_MIN = 2;
/** Longest search kept (longer input is cut). */
export const SELLER_SEARCH_MAX = 100;
/** How many sellers one search returns. */
export const SELLER_SEARCH_LIMIT = 8;

/** Store addresses: the store root (`<sub>.mytallaby.com`) and the old one (`<sub>.tallaby.com`). */
const TALLABY_HOST_SUFFIXES = [".mytallaby.com", ".tallaby.com"];

export type SellerSearchTerms = {
  /** The text as typed (trimmed, spaces collapsed): names and emails. */
  text: string;
  /** A host from a pasted link or domain: lowercase, no scheme, `www.`, port or path. */
  host: string;
  /** The `<sub>` of `<sub>.mytallaby.com` or `<sub>.tallaby.com`, else null. */
  subdomain: string | null;
};

export type SellerSearchStore = { name: string; subdomain: string };

/** One seller the search found (`searchSellersForAdmin`). */
export type SellerSearchResult = {
  id: string;
  businessName: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  suspended: boolean;
  /** Stores not deleted, oldest first, at most 3. */
  stores: SellerSearchStore[];
  /** Custom domains, active first, at most 3. */
  domains: string[];
};

/** Null when there is nothing worth searching. */
export function sellerSearchTerms(input: unknown): SellerSearchTerms | null {
  if (typeof input !== "string") return null;
  const text = input.trim().replace(/\s+/g, " ").slice(0, SELLER_SEARCH_MAX);
  if (text.length < SELLER_SEARCH_MIN) return null;

  const host = text
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .split(/[/?#]/, 1)[0]!
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
  const suffix = TALLABY_HOST_SUFFIXES.find((s) => host.endsWith(s) && host.length > s.length);
  const subdomain = suffix ? host.slice(0, -suffix.length).split(".").pop()! : null;

  return { text, host: host || text.toLowerCase(), subdomain };
}

/** Arabic-Indic and Eastern Arabic digits as 0-9. */
const latinDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));

/**
 * The digits to look for when the admin typed a phone number, else null: the
 * number without its country code or leading zero, so "+20 100 123 4567",
 * "0100 123 4567" and "1001234567" all find each other.
 */
export function phoneSearchDigits(text: string): string | null {
  const typed = latinDigits(text);
  if (!/^[\d\s+().-]+$/.test(typed)) return null;
  const digits = typed.replace(/\D/g, "").replace(/^0020|^20(?=1\d{9}$)|^0+/, "");
  return digits.length >= 4 ? digits : null;
}

/** An order number as typed ("#ORD4F7", "4F7X"), else null: a word with no digit isn't one, unless it starts with ORD. */
export function orderNumberTerm(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const term = latinDigits(input.trim().replace(/^#\s*/, "")).slice(0, SELLER_SEARCH_MAX);
  return term.length >= SELLER_SEARCH_MIN && /\d|^ord/i.test(term) ? term : null;
}

/** `%term%` for ILIKE, with the LIKE wildcards escaped (backslash is Postgres's default escape). */
export function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}
