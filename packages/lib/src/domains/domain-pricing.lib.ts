/**
 * Buy a domain (ROADMAP.md F-133, docs/plans/buy-domain-namecom.md): the
 * rules that need no server — which names we sell, how we price them, and
 * who may own one. Pure; client components import it.
 *
 * Money: name.com bills Tallaby in USD; the seller pays from the EGP store
 * wallet (0217). Owner decision 2026-12-27: seller price = USD cost × 56 + EGP
 * 150, rounded up to the next EGP 50. Everything is integer (USD cents,
 * piastres); no floating point after the API reply is read.
 */

/** EGP per USD we charge at (about 4% over the 53.9007 switch rate, for rate moves). */
export const DOMAIN_USD_TO_EGP_RATE = 56;
/** Our margin per year, on top of the converted cost: EGP 150. */
export const DOMAIN_MARGIN_PIASTRES = 15_000;
/** Seller prices are rounded up to a clean EGP 50. */
export const DOMAIN_PRICE_STEP_PIASTRES = 5_000;

/**
 * The endings sold in v1 (owner, 2026-12-27, after the real prices): no
 * registry requirements, no country papers. Left out: `.store .shop .online
 * .site` (a $1.49 to $2.99 first year, then $50 to $76 a year) and `.co`.
 * `.xyz` also renews for much more than its first year, so the dashboard always
 * shows both prices (Reseller Agreement §3: publish every fee).
 */
export const DOMAIN_TLDS = ["com", "net", "org", "xyz", "me"] as const;
export type DomainTld = (typeof DOMAIN_TLDS)[number];

export function isDomainTld(value: string): value is DomainTld {
  return (DOMAIN_TLDS as readonly string[]).includes(value);
}

/** Registration length in v1. */
export const DOMAIN_YEARS = 1;

/**
 * Countries under comprehensive US sanctions: the Reseller Agreement (§10)
 * forbids serving them, and name.com freezes the account if we do.
 */
export const DOMAIN_BLOCKED_COUNTRIES = ["CU", "IR", "KP", "SY"] as const;

export function isBlockedDomainCountry(country: string): boolean {
  return (DOMAIN_BLOCKED_COUNTRIES as readonly string[]).includes(country.toUpperCase());
}

/** The links every buy screen shows (Reseller Agreement §2, §6). */
export const NAMECOM_REGISTRATION_AGREEMENT_URL = "https://www.name.com/policies/registration-agreement";
export const REGISTRANT_RIGHTS_URL = "https://www.icann.org/resources/pages/benefits-2013-09-16-en";

/** A USD amount from the API (e.g. 10.99) as integer cents. */
export function usdToCents(usd: number): number {
  if (!Number.isFinite(usd) || usd < 0) throw new RangeError(`Bad USD amount ${usd}`);
  return Math.round(usd * 100);
}

/** What the seller pays, in piastres, for a name that costs us `costCents` (USD cents). */
export function domainPricePiastres(costCents: number): number {
  if (!Number.isInteger(costCents) || costCents < 0) throw new RangeError(`Bad cost ${costCents}`);
  // 1 US cent × 56 EGP/USD = 56 piastres.
  const raw = costCents * DOMAIN_USD_TO_EGP_RATE + DOMAIN_MARGIN_PIASTRES;
  return Math.ceil(raw / DOMAIN_PRICE_STEP_PIASTRES) * DOMAIN_PRICE_STEP_PIASTRES;
}

export type DomainNameProblem = "empty" | "invalid" | "tld" | "reserved" | "too_long";

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * A name the seller typed, cleaned: lowercase, no scheme, path, `www.` or
 * trailing dot. ASCII only in v1 (no Arabic IDNs).
 */
export function normalizeDomainName(input: string): string {
  let value = input.trim().toLowerCase();
  value = value.replace(/^[a-z]+:\/\//, "");
  value = value.split(/[/?#]/)[0] ?? "";
  value = value.replace(/\.$/, "").replace(/^www\./, "");
  return value;
}

/** Null when `domain` (already normalised) is a name we sell: one label + a listed ending. */
export function domainNameProblem(domain: string): DomainNameProblem | null {
  if (!domain) return "empty";
  if (domain.length > 253) return "too_long";
  const parts = domain.split(".");
  if (parts.length !== 2) return "invalid";
  const [sld, tld] = parts as [string, string];
  if (!isDomainTld(tld)) return "tld";
  if (sld.length > 63) return "too_long";
  if (!LABEL_RE.test(sld) || sld.includes("--")) return "invalid";
  if (sld.includes("tallaby")) return "reserved";
  return null;
}

/** A search keyword from free text (a store name): ASCII letters and digits joined by hyphens. */
export function domainKeyword(input: string): string {
  return normalizeDomainName(input)
    .replace(/\.[a-z]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 63);
}
