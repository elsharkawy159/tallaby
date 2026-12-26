/**
 * DNS for a bought domain (F-133e): the records name.com must hold so the
 * domain opens the store, and the plan to get there from what is there now.
 * Pure. Only web-routing records (A, AAAA, ANAME, CNAME) on the hosts we route
 * (root and www) are replaced; MX, other TXT and every other host are kept, so
 * a seller's email records survive.
 */
import type { DnsTarget, DomainVerificationRecord } from "../storefront/custom-domain-provider.lib";
import { relativeDnsName } from "../storefront/custom-domain-registrar.lib";
import type { NamecomRecord, NamecomRecordInput, NamecomRecordType } from "./namecom.server";

export const DNS_TTL = 300;

const ROUTING_TYPES = new Set(["A", "AAAA", "ANAME", "CNAME"]);

/** name.com wants "" for the root; we write "@". */
function hostOf(name: string): string {
  return name === "@" ? "" : name.toLowerCase();
}

function namecomType(type: DnsTarget["type"]): NamecomRecordType {
  return type === "ALIAS" ? "ANAME" : type;
}

/** The records the domain needs: the provider's routing plus its ownership/certificate TXT records. */
export function desiredDnsRecords(
  domain: string,
  routing: readonly DnsTarget[],
  verification: readonly DomainVerificationRecord[],
): NamecomRecordInput[] {
  const records: NamecomRecordInput[] = routing.map((r) => ({
    host: hostOf(r.name),
    type: namecomType(r.type),
    answer: r.value.replace(/\.$/, ""),
    ttl: DNS_TTL,
  }));
  for (const v of verification) {
    if (v.type.toUpperCase() !== "TXT") continue;
    records.push({ host: hostOf(relativeDnsName(v.domain, domain)), type: "TXT", answer: v.value, ttl: DNS_TTL });
  }
  return records;
}

export type DnsChange =
  | { op: "create"; record: NamecomRecordInput }
  | { op: "update"; id: number; record: NamecomRecordInput }
  | { op: "delete"; id: number };

function same(a: string | null | undefined, b: string): boolean {
  return (a ?? "").replace(/\.$/, "").toLowerCase() === b.replace(/\.$/, "").toLowerCase();
}

/**
 * The changes that turn `existing` into a zone holding `desired`:
 *   - on a host we route, any other web-routing record is removed (parking
 *     A records, a CNAME next to our A) — two answers would split traffic;
 *   - a routing record of the right type with a wrong answer is updated;
 *   - TXT records are only added, never changed or removed.
 */
export function planDnsChanges(desired: readonly NamecomRecordInput[], existing: readonly NamecomRecord[]): DnsChange[] {
  const changes: DnsChange[] = [];
  const used = new Set<number>();
  const routedHosts = new Set(desired.filter((r) => ROUTING_TYPES.has(r.type)).map((r) => r.host));

  for (const want of desired) {
    if (want.type === "TXT") {
      const match = existing.find((e) => (e.type ?? "").toUpperCase() === "TXT" && (e.host ?? "") === want.host && same(e.answer, want.answer));
      if (!match) changes.push({ op: "create", record: want });
      else used.add(match.id);
      continue;
    }
    const exact = existing.find(
      (e) => !used.has(e.id) && (e.type ?? "").toUpperCase() === want.type && (e.host ?? "") === want.host && same(e.answer, want.answer),
    );
    if (exact) {
      used.add(exact.id);
      continue;
    }
    const sameType = existing.find((e) => !used.has(e.id) && (e.type ?? "").toUpperCase() === want.type && (e.host ?? "") === want.host);
    if (sameType) {
      used.add(sameType.id);
      changes.push({ op: "update", id: sameType.id, record: want });
    } else {
      changes.push({ op: "create", record: want });
    }
  }

  for (const e of existing) {
    if (used.has(e.id)) continue;
    if (ROUTING_TYPES.has((e.type ?? "").toUpperCase()) && routedHosts.has(e.host ?? "")) {
      changes.push({ op: "delete", id: e.id });
    }
  }
  // Deletes first, so a CNAME never sits beside another record on the same host.
  return [...changes.filter((c) => c.op === "delete"), ...changes.filter((c) => c.op !== "delete")];
}
