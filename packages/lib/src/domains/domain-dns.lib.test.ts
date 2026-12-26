import { describe, expect, it } from "vitest";

import { cloudflareRoutingRecords, vercelRoutingRecords } from "../storefront/custom-domain-provider.lib";
import { desiredDnsRecords, planDnsChanges } from "./domain-dns.lib";

describe("desiredDnsRecords", () => {
  it("maps Vercel routing to name.com records", () => {
    expect(desiredDnsRecords("faster.com", vercelRoutingRecords("faster.com"), [])).toEqual([
      { host: "", type: "A", answer: "76.76.21.21", ttl: 300 },
      { host: "www", type: "CNAME", answer: "cname.vercel-dns.com", ttl: 300 },
    ]);
  });

  it("uses ANAME for Cloudflare's root ALIAS and adds the TXT records", () => {
    const records = desiredDnsRecords("faster.com", cloudflareRoutingRecords("faster.com", "shops.tallaby.com"), [
      { type: "TXT", domain: "_cf-custom-hostname.faster.com", value: "abc", reason: "ownership" },
    ]);
    expect(records).toContainEqual({ host: "", type: "ANAME", answer: "shops.tallaby.com", ttl: 300 });
    expect(records).toContainEqual({ host: "_cf-custom-hostname", type: "TXT", answer: "abc", ttl: 300 });
  });
});

describe("planDnsChanges", () => {
  const desired = desiredDnsRecords("faster.com", vercelRoutingRecords("faster.com"), [
    { type: "TXT", domain: "_vercel.faster.com", value: "vc=1", reason: "" },
  ]);

  it("creates everything on an empty zone", () => {
    expect(planDnsChanges(desired, []).map((c) => c.op)).toEqual(["create", "create", "create"]);
  });

  it("removes parking records, updates a wrong CNAME and keeps MX and other TXT", () => {
    const existing = [
      { id: 1, host: "", type: "A", answer: "1.2.3.4" },
      { id: 2, host: "", type: "A", answer: "5.6.7.8" },
      { id: 3, host: "www", type: "CNAME", answer: "parking.name.com" },
      { id: 4, host: "", type: "MX", answer: "mx.mail.com" },
      { id: 5, host: "", type: "TXT", answer: "v=spf1 include:mail.com ~all" },
      { id: 6, host: "shop", type: "A", answer: "9.9.9.9" },
    ];
    const changes = planDnsChanges(desired, existing);
    expect(changes).toEqual([
      { op: "delete", id: 2 },
      { op: "update", id: 1, record: { host: "", type: "A", answer: "76.76.21.21", ttl: 300 } },
      { op: "update", id: 3, record: { host: "www", type: "CNAME", answer: "cname.vercel-dns.com", ttl: 300 } },
      { op: "create", record: { host: "_vercel", type: "TXT", answer: "vc=1", ttl: 300 } },
    ]);
  });

  it("removes a CNAME on the root when we want an A there", () => {
    const changes = planDnsChanges(desired, [{ id: 7, host: "", type: "ANAME", answer: "old.example" }]);
    expect(changes[0]).toEqual({ op: "delete", id: 7 });
  });

  it("does nothing when the zone is already right", () => {
    const existing = [
      { id: 1, host: "", type: "A", answer: "76.76.21.21" },
      { id: 2, host: "www", type: "CNAME", answer: "cname.vercel-dns.com." },
      { id: 3, host: "_vercel", type: "TXT", answer: "vc=1" },
    ];
    expect(planDnsChanges(desired, existing)).toEqual([]);
  });
});
