/**
 * Website › Domain › Custom domain: the DNS records a seller adds at their
 * DNS host, and short per-host steps (owner, 2026-11-10: a seller on
 * Hostinger got stuck on the TTL field; 2026-12-02: a Hostinger seller was
 * asked for an ALIAS record Hostinger doesn't offer). Display only: the
 * routing records come from the domain's provider on the server
 * (`routingRecords()` in `packages/lib/src/storefront/custom-domain-provider.ts`,
 * Vercel or Cloudflare), filtered for the seller's DNS host by
 * `dnsRoutingPlan` (`custom-domain-registrar.lib.ts`), and nothing here
 * changes how a domain is attached or verified.
 *
 * Step texts are message keys under `settings.customDomain.guide.steps`;
 * the hosts' field and menu names stay in Latin because they show them in English.
 */

import { splitDomain, type DnsTarget } from "@workspace/lib/storefront/custom-domain-provider.lib";
import {
  dnsRoutingPlan,
  relativeDnsName,
  type DnsHostChoice,
  type DnsHostId,
} from "@workspace/lib/storefront/custom-domain-registrar.lib";

export { splitDomain };

/** TTL we show on every record: 1 hour, accepted by every listed registrar. */
export const RECOMMENDED_TTL = 3600;
/** Any TTL in this range works (Hostinger's input starts at 60). */
export const MIN_TTL = 60;
export const MAX_TTL = 3600;

export type DnsRecord = { type: string; name: string; value: string; ttl: number };

type VerificationInput = readonly { type: string; domain: string; value: string }[];

function withTtl(records: readonly { type: string; name: string; value: string }[]): DnsRecord[] {
  return records.map((r) => ({ type: r.type, name: r.name, value: r.value, ttl: RECOMMENDED_TTL }));
}

/**
 * The routing records for `domain` (always stored without `www.`) and its
 * `www.`, as the provider gives them, plus the provider's ownership and
 * certificate TXT records. Names are what registrars expect: `@` for the
 * root, the host part otherwise.
 */
export function dnsRecords(domain: string, routing: readonly DnsTarget[], verification: VerificationInput = []): DnsRecord[] {
  return [...withTtl(routing), ...withTtl(verification.map((v) => ({ type: v.type, name: relativeDnsName(v.domain, domain), value: v.value })))];
}

/** What the seller sets up, in the safe order the page shows it. */
export type DnsSetup = {
  /** Step 1: ownership and certificate TXT records. Adding them changes nothing that is live. */
  verification: DnsRecord[];
  /** Step 2: the records that move the domain to the store. Only types the DNS host offers. */
  routing: DnsRecord[];
  /** Step 3: the host can't point the root at us, so forward it to `https://www.<domain>`. */
  forwardRoot: boolean;
};

/** `dnsRecords` split into steps and filtered for the seller's DNS host (null: not chosen, treated as unknown). */
export function dnsSetup(
  domain: string,
  routing: readonly DnsTarget[],
  verification: VerificationInput,
  host: DnsHostChoice | null,
): DnsSetup {
  const plan = dnsRoutingPlan(routing, host);
  return {
    verification: withTtl(verification.map((v) => ({ type: v.type, name: relativeDnsName(v.domain, domain), value: v.value }))),
    routing: withTtl(plan.records),
    forwardRoot: plan.forwardRoot,
  };
}

/** Message keys under `settings.customDomain.guide.steps`. */
export type GuideStep = "open" | "openGeneric" | "add" | "ttlHostinger" | "ttlGodaddy" | "ttlAuto" | "ttlCloudflare" | "ttlNumber" | "save";

export type RegistrarGuide = {
  id: DnsHostId;
  /** Shown in Latin. */
  label: string;
  /** Where DNS records live in the registrar's menu, or null when we don't name it. */
  menu: string | null;
  /** The registrar's own field names. */
  fields: { name: string; value: string };
  steps: readonly GuideStep[];
};

/** How to add one record at each DNS host. What each host supports lives in `DNS_HOST_CAPABILITIES`. */
export const REGISTRAR_GUIDES: readonly RegistrarGuide[] = [
  {
    id: "hostinger",
    label: "Hostinger",
    menu: "Domains → Manage → DNS / Nameservers → Manage DNS records",
    fields: { name: "Name", value: "Points to" },
    steps: ["open", "add", "ttlHostinger", "save"],
  },
  {
    id: "godaddy",
    label: "GoDaddy",
    menu: "Domain Portfolio → your domain → DNS → Add New Record",
    fields: { name: "Name", value: "Value" },
    steps: ["open", "add", "ttlGodaddy", "save"],
  },
  {
    id: "namecheap",
    label: "Namecheap",
    menu: "Domain List → Manage → Advanced DNS → Add New Record",
    fields: { name: "Host", value: "Value" },
    steps: ["open", "add", "ttlAuto", "save"],
  },
  {
    id: "cloudflare",
    label: "Cloudflare",
    menu: "your domain → DNS → Records → Add record",
    fields: { name: "Name", value: "Target / Content" }, // CNAME: Target, TXT: Content,
    steps: ["open", "add", "ttlCloudflare", "save"],
  },
  {
    id: "egyhosting",
    label: "EgyHosting",
    menu: null,
    fields: { name: "Name / Host", value: "Value / Points to" },
    steps: ["openGeneric", "add", "ttlNumber", "save"],
  },
  {
    id: "other",
    label: "Other",
    menu: null,
    fields: { name: "Name / Host", value: "Value / Points to" },
    steps: ["openGeneric", "add", "ttlNumber", "save"],
  },
];

/** The guide for a host id (the "other" guide when none is chosen). */
export function registrarGuide(id: DnsHostId | null | undefined): RegistrarGuide {
  return REGISTRAR_GUIDES.find((g) => g.id === id) ?? REGISTRAR_GUIDES.at(-1)!;
}

/** Where the seller is in the switch-over, from the stored status (no extra provider call). */
export const DNS_PROGRESS_STEPS = ["validating", "ready", "active"] as const;
export type DnsProgress = (typeof DNS_PROGRESS_STEPS)[number];

export function dnsProgress(status: "pending" | "active" | "failed", verificationCount: number): DnsProgress {
  if (status === "active") return "active";
  return verificationCount > 0 ? "validating" : "ready";
}
