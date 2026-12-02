import { describe, expect, it } from "vitest";
import { cloudflareRoutingRecords, vercelRoutingRecords } from "./custom-domain-provider.lib";
import {
  DNS_HOST_CAPABILITIES,
  DNS_HOST_IDS,
  dnsHostChoiceFromMeta,
  dnsRoutingPlan,
  parseDnsHostChoice,
  relativeDnsName,
  supportsApexAlias,
} from "./custom-domain-registrar.lib";

const TARGET = "shops.tallaby.com";
const cf = cloudflareRoutingRecords("yjo-brand.shop", TARGET);

describe("DNS host capabilities", () => {
  it("covers every host, with Other last", () => {
    expect(Object.keys(DNS_HOST_CAPABILITIES).sort()).toEqual([...DNS_HOST_IDS].sort());
    expect(DNS_HOST_IDS.at(-1)).toBe("other");
  });

  it("matches what each host offers at the root (checked 2026-12-02)", () => {
    expect(DNS_HOST_CAPABILITIES.hostinger.apexAlias).toBe("no");
    expect(DNS_HOST_CAPABILITIES.godaddy.apexAlias).toBe("no");
    expect(DNS_HOST_CAPABILITIES.namecheap).toMatchObject({ apexAlias: "yes", apexType: "ALIAS" });
    expect(DNS_HOST_CAPABILITIES.cloudflare).toMatchObject({ apexAlias: "yes", apexType: "CNAME" });
    expect(DNS_HOST_CAPABILITIES.egyhosting.apexAlias).toBe("unknown");
    expect(DNS_HOST_CAPABILITIES.other.apexAlias).toBe("unknown");
  });

  it("names the forwarding menu for every host without ALIAS that we know", () => {
    for (const id of DNS_HOST_IDS) {
      const c = DNS_HOST_CAPABILITIES[id];
      if (c.apexAlias === "no") expect(c.forwardingMenu, id).toBeTruthy();
    }
  });

  it("treats unknown as no ALIAS unless the seller turns the switch on", () => {
    expect(supportsApexAlias({ id: "other", alias: false })).toBe(false);
    expect(supportsApexAlias({ id: "other", alias: true })).toBe(true);
    expect(supportsApexAlias({ id: "egyhosting", alias: true })).toBe(true);
    // The switch never overrides a known answer.
    expect(supportsApexAlias({ id: "hostinger", alias: true })).toBe(false);
    expect(supportsApexAlias({ id: "namecheap", alias: false })).toBe(true);
  });
});

describe("dnsRoutingPlan", () => {
  it("Hostinger: CNAME www only, never an ALIAS, and a root forwarding step", () => {
    const plan = dnsRoutingPlan(cf, { id: "hostinger", alias: false });
    expect(plan).toEqual({ records: [{ type: "CNAME", name: "www", value: TARGET }], forwardRoot: true });
  });

  it("GoDaddy: same as Hostinger", () => {
    expect(dnsRoutingPlan(cf, { id: "godaddy", alias: false }).forwardRoot).toBe(true);
    expect(dnsRoutingPlan(cf, { id: "godaddy", alias: false }).records.map((r) => r.type)).toEqual(["CNAME"]);
  });

  it("Namecheap: ALIAS @ + CNAME www", () => {
    expect(dnsRoutingPlan(cf, { id: "namecheap", alias: false })).toEqual({
      records: [
        { type: "ALIAS", name: "@", value: TARGET },
        { type: "CNAME", name: "www", value: TARGET },
      ],
      forwardRoot: false,
    });
  });

  it("Cloudflare: CNAME @ (flattened) + CNAME www", () => {
    expect(dnsRoutingPlan(cf, { id: "cloudflare", alias: false }).records).toEqual([
      { type: "CNAME", name: "@", value: TARGET },
      { type: "CNAME", name: "www", value: TARGET },
    ]);
  });

  it("Other: no ALIAS unless the switch is on; no choice yet is the same as Other", () => {
    expect(dnsRoutingPlan(cf, { id: "other", alias: false }).forwardRoot).toBe(true);
    expect(dnsRoutingPlan(cf, null)).toEqual(dnsRoutingPlan(cf, { id: "other", alias: false }));
    expect(dnsRoutingPlan(cf, { id: "other", alias: true }).records[0]).toEqual({ type: "ALIAS", name: "@", value: TARGET });
  });

  it("leaves Vercel rows and sub-host domains unchanged", () => {
    const vercel = vercelRoutingRecords("faster-eg.com");
    for (const id of DNS_HOST_IDS) {
      expect(dnsRoutingPlan(vercel, { id, alias: false })).toEqual({ records: vercel, forwardRoot: false });
    }
    const sub = cloudflareRoutingRecords("shop.faster-eg.com", TARGET);
    expect(dnsRoutingPlan(sub, { id: "hostinger", alias: false })).toEqual({ records: sub, forwardRoot: false });
  });
});

describe("relativeDnsName", () => {
  it("shortens TXT names to what the Name field expects", () => {
    expect(relativeDnsName("_cf-custom-hostname.www.yjo-brand.shop", "yjo-brand.shop")).toBe("_cf-custom-hostname.www");
    expect(relativeDnsName("_acme-challenge.www.yjo-brand.shop", "yjo-brand.shop")).toBe("_acme-challenge.www");
    expect(relativeDnsName("_cf-custom-hostname.yjo-brand.shop.", "yjo-brand.shop")).toBe("_cf-custom-hostname");
    expect(relativeDnsName("yjo-brand.shop", "yjo-brand.shop")).toBe("@");
  });

  it("is relative to the root domain for a sub-host or a country domain", () => {
    expect(relativeDnsName("_acme-challenge.www.shop.faster-eg.com", "shop.faster-eg.com")).toBe("_acme-challenge.www.shop");
    expect(relativeDnsName("_acme-challenge.faster.com.eg", "faster.com.eg")).toBe("_acme-challenge");
    expect(relativeDnsName("other.example.org", "faster-eg.com")).toBe("other.example.org");
  });
});

describe("stored choice", () => {
  it("parses a valid choice and keeps alias only where it counts", () => {
    expect(parseDnsHostChoice({ id: "hostinger" })).toEqual({ id: "hostinger", alias: false });
    expect(parseDnsHostChoice({ id: "other", alias: true })).toEqual({ id: "other", alias: true });
    expect(parseDnsHostChoice({ id: "godaddy", alias: true })).toEqual({ id: "godaddy", alias: false });
  });

  it("rejects anything else", () => {
    for (const bad of [null, undefined, "hostinger", [], {}, { id: "route53" }, { id: "other", alias: "yes" }, { id: 1 }]) {
      expect(parseDnsHostChoice(bad)).toBeNull();
    }
  });

  it("reads it from provider_meta next to the provider's own keys", () => {
    expect(dnsHostChoiceFromMeta({ hostnames: { "a.com": "id" }, primary: "www", dnsHost: { id: "namecheap", alias: false } })).toEqual({
      id: "namecheap",
      alias: false,
    });
    expect(dnsHostChoiceFromMeta(null)).toBeNull();
    expect(dnsHostChoiceFromMeta({ hostnames: {} })).toBeNull();
  });
});
