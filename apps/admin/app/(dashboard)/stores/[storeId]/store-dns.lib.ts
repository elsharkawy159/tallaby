import { customDomainProvider, type DomainVerificationRecord } from "@workspace/lib/storefront/custom-domain-provider";
import { dnsHostChoiceFromMeta, dnsRoutingPlan, relativeDnsName } from "@workspace/lib/storefront/custom-domain-registrar.lib";

/**
 * The DNS records a pending domain still needs, as the seller's domain tab
 * shows them: the Host is relative to the root domain, so `@`, `www`,
 * `_vercel`. Typing the full name there makes Namecheap and others create
 * `faster-eg.com.faster-eg.com`. The routing records come from the row's
 * provider (Vercel or Cloudflare), filtered for the DNS host the seller picked
 * (`provider_meta.dnsHost`): no ALIAS for a host without one.
 */
export function storeDnsPlan(row: { domain: string; provider: string; verification: unknown; providerMeta: unknown }) {
  const dnsHost = dnsHostChoiceFromMeta(row.providerMeta);
  const plan = dnsRoutingPlan(customDomainProvider(row.provider).routingRecords(row.domain), dnsHost);
  const verification = Array.isArray(row.verification) ? (row.verification as DomainVerificationRecord[]) : [];
  const records = [
    ...verification.map((record) => ({ type: record.type, name: relativeDnsName(record.domain, row.domain), value: record.value })),
    ...plan.records,
  ];
  return {
    records,
    hasAlias: records.some((record) => record.type === "ALIAS"),
    forwardRoot: plan.forwardRoot,
    dnsHost: dnsHost ? `${dnsHost.id}${dnsHost.alias ? " (says it supports ALIAS)" : ""}` : "not chosen (shown as Other)",
  };
}
