/**
 * Seller custom domains: what each DNS host (where the seller manages the
 * domain's DNS, usually where they bought it) supports, and the records we
 * may show for it (incident 2026-12-02: a Hostinger seller was asked for an
 * `ALIAS @` record that Hostinger doesn't offer, and deleted his records
 * while trying). Pure; used by the dashboard's Website › Domain page and by
 * Admin's store page. Nothing here changes how a domain is attached, checked
 * or served.
 *
 * Rule: a seller is never shown a record type their DNS host lacks. A host
 * with no apex ALIAS (or unknown) gets `CNAME www` only, plus a step to
 * forward the root to `https://www.<domain>`; the Cloudflare check then makes
 * the domain live on `www.` (`provider_meta.primary = "www"`).
 *
 * Sources (checked 2026-12-02):
 * - Hostinger: record types A, MX, AAAA, CNAME, SRV, TXT seen by a seller
 *   (owner, 2026-12-02); redirects: Domains → Manage → DNS / Nameservers →
 *   Redirects (https://www.hostinger.com/support/3212384-how-to-redirect-a-domain-without-a-hosting-plan/).
 * - GoDaddy: no ALIAS/ANAME (https://docs.aws.amazon.com/amplify/latest/userguide/to-add-a-custom-domain-managed-by-godaddy.html);
 *   forwarding: Domain Portfolio → domain → DNS → Forwarding, locks the @ A
 *   record (https://www.godaddy.com/en/help/forward-my-domain-12123).
 * - Namecheap: ALIAS in Advanced DNS (https://www.namecheap.com/support/knowledgebase/article.aspx/10128/2237/how-to-create-an-alias-record);
 *   URL Redirect Record (https://www.namecheap.com/support/knowledgebase/article.aspx/385/2237/how-to-redirect-a-url-for-a-domain/).
 * - Cloudflare: a CNAME at the apex is flattened on every plan
 *   (https://developers.cloudflare.com/dns/cname-flattening/set-up-cname-flattening/).
 * - EgyHosting: no public docs found, so unknown (treated as no ALIAS).
 */

import { splitDomain, type DnsTarget } from "./custom-domain-provider.lib";

export const DNS_HOST_IDS = ["hostinger", "godaddy", "namecheap", "cloudflare", "egyhosting", "other"] as const;
export type DnsHostId = (typeof DNS_HOST_IDS)[number];

export function isDnsHostId(value: unknown): value is DnsHostId {
  return typeof value === "string" && (DNS_HOST_IDS as readonly string[]).includes(value);
}

export type DnsHostCapabilities = {
  /**
   * Can the root (`@`) point at a host name? "unknown" is treated as "no"
   * unless the seller says their host supports ALIAS/ANAME.
   */
  apexAlias: "yes" | "no" | "unknown";
  /** The record type the host's form uses for that (Cloudflare flattens a CNAME). */
  apexType: "ALIAS" | "CNAME";
  /** Where the host forwards a domain to a URL, in its own (Latin) words; null when we don't know. */
  forwardingMenu: string | null;
};

export const DNS_HOST_CAPABILITIES: Readonly<Record<DnsHostId, DnsHostCapabilities>> = {
  hostinger: { apexAlias: "no", apexType: "ALIAS", forwardingMenu: "Domains → Manage → DNS / Nameservers → Redirects" },
  godaddy: { apexAlias: "no", apexType: "ALIAS", forwardingMenu: "Domain Portfolio → your domain → DNS → Forwarding → Add Forwarding" },
  namecheap: { apexAlias: "yes", apexType: "ALIAS", forwardingMenu: "Domain List → Manage → Advanced DNS → Add New Record → URL Redirect Record" },
  cloudflare: { apexAlias: "yes", apexType: "CNAME", forwardingMenu: "your domain → Rules → Redirect Rules" },
  egyhosting: { apexAlias: "unknown", apexType: "ALIAS", forwardingMenu: null },
  other: { apexAlias: "unknown", apexType: "ALIAS", forwardingMenu: null },
};

/**
 * The seller's choice, kept in `seller_custom_domains.provider_meta.dnsHost`
 * so the page reopens with it. `alias` is the seller's "my DNS host supports
 * ALIAS/ANAME" switch; it only counts for a host whose support is unknown.
 */
export type DnsHostChoice = { id: DnsHostId; alias: boolean };

/** The `provider_meta` key that holds the choice. */
export const DNS_HOST_META_KEY = "dnsHost";

/** Strict: an unknown id or extra junk gives null (the page then asks again). */
export function parseDnsHostChoice(value: unknown): DnsHostChoice | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, alias } = value as { id?: unknown; alias?: unknown };
  if (!isDnsHostId(id)) return null;
  if (alias !== undefined && typeof alias !== "boolean") return null;
  return { id, alias: alias === true && DNS_HOST_CAPABILITIES[id].apexAlias === "unknown" };
}

/** The stored choice of a row, from its `provider_meta`. */
export function dnsHostChoiceFromMeta(providerMeta: unknown): DnsHostChoice | null {
  if (!providerMeta || typeof providerMeta !== "object" || Array.isArray(providerMeta)) return null;
  return parseDnsHostChoice((providerMeta as Record<string, unknown>)[DNS_HOST_META_KEY]);
}

/** True when the root can point at us through this host (ALIAS, ANAME or a flattened CNAME). */
export function supportsApexAlias(choice: DnsHostChoice): boolean {
  const apexAlias = DNS_HOST_CAPABILITIES[choice.id].apexAlias;
  return apexAlias === "yes" || (apexAlias === "unknown" && choice.alias);
}

export type DnsRoutingPlan = {
  /** The routing records to show, in order. Never an ALIAS for a host without one. */
  records: DnsTarget[];
  /** True when the root can't take a record and must be forwarded to `https://www.<domain>`. */
  forwardRoot: boolean;
};

/**
 * The routing records for this DNS host. Only an `ALIAS` record changes:
 * a host with apex support gets it in its own type (`CNAME @` on Cloudflare);
 * any other host (or no choice yet: the safe default) gets it dropped and a
 * root forwarding step instead. Vercel rows (`A @`) and sub-host domains
 * (CNAMEs only) come back unchanged.
 */
export function dnsRoutingPlan(routing: readonly DnsTarget[], choice: DnsHostChoice | null): DnsRoutingPlan {
  if (!routing.some((r) => r.type === "ALIAS")) return { records: [...routing], forwardRoot: false };
  if (choice && supportsApexAlias(choice)) {
    const type = DNS_HOST_CAPABILITIES[choice.id].apexType;
    return { records: routing.map((r) => (r.type === "ALIAS" ? { ...r, type } : r)), forwardRoot: false };
  }
  return { records: routing.filter((r) => r.type !== "ALIAS"), forwardRoot: true };
}

/**
 * A full record name as the DNS host's Name/Host field wants it: relative to
 * the root domain (`_cf-custom-hostname.www.faster-eg.com` → `_cf-custom-hostname.www`,
 * `_acme-challenge.www.shop.faster.com.eg` → `_acme-challenge.www.shop`), `@`
 * for the root itself. A name outside the domain is left as it is.
 */
export function relativeDnsName(fqdn: string, domain: string): string {
  const name = fqdn.toLowerCase().replace(/\.$/, "");
  const { root } = splitDomain(domain);
  if (name === root) return "@";
  return name.endsWith(`.${root}`) ? name.slice(0, -(root.length + 1)) : name;
}
