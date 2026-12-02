import { describe, expect, it } from "vitest";
import en from "../../../../../../../messages/en.json";
import ar from "../../../../../../../messages/ar.json";
import { DOMAIN_PROVIDERS } from "./domain-providers.lib";
import {
  VERCEL_APEX_A_RECORD as APEX_A_RECORD,
  VERCEL_CNAME_TARGET as CNAME_TARGET,
  cloudflareRoutingRecords,
  vercelRoutingRecords,
} from "@workspace/lib/storefront/custom-domain-provider.lib";
import { DNS_HOST_IDS } from "@workspace/lib/storefront/custom-domain-registrar.lib";
import {
  DNS_PROGRESS_STEPS,
  MAX_TTL,
  MIN_TTL,
  RECOMMENDED_TTL,
  REGISTRAR_GUIDES,
  dnsProgress,
  dnsRecords,
  dnsSetup,
  registrarGuide,
  splitDomain,
} from "./domain-dns.lib";

describe("TTL", () => {
  it("recommends a value every registrar accepts (60–3600)", () => {
    expect(MIN_TTL).toBe(60);
    expect(MAX_TTL).toBe(3600);
    expect(RECOMMENDED_TTL).toBeGreaterThanOrEqual(MIN_TTL);
    expect(RECOMMENDED_TTL).toBeLessThanOrEqual(MAX_TTL);
  });
});

describe("splitDomain", () => {
  it("treats a plain or country second-level domain as the root", () => {
    expect(splitDomain("faster-eg.com")).toEqual({ root: "faster-eg.com", label: null });
    expect(splitDomain("faster.com.eg")).toEqual({ root: "faster.com.eg", label: null });
    expect(splitDomain("shop.co.uk")).toEqual({ root: "shop.co.uk", label: null });
  });

  it("returns the host label of a subdomain", () => {
    expect(splitDomain("shop.faster-eg.com")).toEqual({ root: "faster-eg.com", label: "shop" });
    expect(splitDomain("shop.faster.com.eg")).toEqual({ root: "faster.com.eg", label: "shop" });
    expect(splitDomain("a.b.faster.io")).toEqual({ root: "faster.io", label: "a.b" });
  });
});

describe("dnsRecords", () => {
  it("uses @ and www for a root domain, each with the recommended TTL", () => {
    expect(dnsRecords("faster-eg.com", vercelRoutingRecords("faster-eg.com"))).toEqual([
      { type: "A", name: "@", value: APEX_A_RECORD, ttl: RECOMMENDED_TTL },
      { type: "CNAME", name: "www", value: CNAME_TARGET, ttl: RECOMMENDED_TTL },
    ]);
  });

  it("uses the subdomain label and CNAMEs for a subdomain", () => {
    expect(dnsRecords("shop.faster-eg.com", vercelRoutingRecords("shop.faster-eg.com")).map((r) => [r.type, r.name, r.value])).toEqual([
      ["CNAME", "shop", CNAME_TARGET],
      ["CNAME", "www.shop", CNAME_TARGET],
    ]);
  });

  it("shows Vercel's TXT records by their host part", () => {
    const records = dnsRecords("shop.faster-eg.com", vercelRoutingRecords("shop.faster-eg.com"), [
      { type: "TXT", domain: "_vercel.faster-eg.com", value: "vc-domain-verify=x" },
    ]);
    expect(records.at(-1)).toEqual({ type: "TXT", name: "_vercel", value: "vc-domain-verify=x", ttl: RECOMMENDED_TTL });
  });

  it("shows Cloudflare's CNAME target, an ALIAS at the root, and its TXT records by host part", () => {
    const records = dnsRecords("faster-eg.com", cloudflareRoutingRecords("faster-eg.com", "shops.tallaby.com"), [
      { type: "TXT", domain: "_cf-custom-hostname.www.faster-eg.com", value: "uuid-1" },
    ]);
    expect(records).toEqual([
      { type: "ALIAS", name: "@", value: "shops.tallaby.com", ttl: RECOMMENDED_TTL },
      { type: "CNAME", name: "www", value: "shops.tallaby.com", ttl: RECOMMENDED_TTL },
      { type: "TXT", name: "_cf-custom-hostname.www", value: "uuid-1", ttl: RECOMMENDED_TTL },
    ]);
  });
});

describe("registrar guides", () => {
  it("has a guide for every suggested provider, plus Other last", () => {
    const ids = REGISTRAR_GUIDES.map((g) => g.id);
    for (const p of DOMAIN_PROVIDERS) expect(ids).toContain(p.id);
    expect(ids.at(-1)).toBe("other");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps 3–5 steps, names the menu when it uses the open step, and turns Cloudflare's proxy off", () => {
    for (const g of REGISTRAR_GUIDES) {
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      expect(g.steps.length).toBeLessThanOrEqual(5);
      if (g.steps.includes("open")) expect(g.menu).toBeTruthy();
      expect(g.steps.some((s) => s.startsWith("ttl"))).toBe(true);
    }
    expect(REGISTRAR_GUIDES.find((g) => g.id === "cloudflare")?.steps).toContain("ttlCloudflare");
  });

  it("has every step text in Arabic and English", () => {
    for (const messages of [en, ar]) {
      const steps = messages.settings.customDomain.guide.steps as Record<string, string>;
      for (const g of REGISTRAR_GUIDES) for (const s of g.steps) expect(steps[s], s).toBeTruthy();
    }
  });
});

describe("dnsSetup (registrar-aware, incident 2026-12-02)", () => {
  const routing = cloudflareRoutingRecords("yjo-brand.shop", "shops.tallaby.com");
  const verification = [
    { type: "TXT", domain: "_cf-custom-hostname.www.yjo-brand.shop", value: "uuid-www" },
    { type: "TXT", domain: "_acme-challenge.www.yjo-brand.shop", value: "acme-www" },
  ];

  it("Hostinger: TXT first (short names), then CNAME www only, then forward the root", () => {
    const setup = dnsSetup("yjo-brand.shop", routing, verification, { id: "hostinger", alias: false });
    expect(setup.verification.map((r) => [r.type, r.name])).toEqual([
      ["TXT", "_cf-custom-hostname.www"],
      ["TXT", "_acme-challenge.www"],
    ]);
    expect(setup.routing).toEqual([{ type: "CNAME", name: "www", value: "shops.tallaby.com", ttl: RECOMMENDED_TTL }]);
    expect(setup.forwardRoot).toBe(true);
  });

  it("never shows an ALIAS to a host without one, nor before the seller picks a host", () => {
    for (const host of [null, { id: "hostinger", alias: false }, { id: "godaddy", alias: false }, { id: "egyhosting", alias: false }, { id: "other", alias: false }] as const) {
      expect(dnsSetup("yjo-brand.shop", routing, [], host).routing.some((r) => r.type === "ALIAS")).toBe(false);
    }
  });

  it("Namecheap keeps ALIAS @; Cloudflare gets a flattened CNAME @; Other with the switch on gets ALIAS", () => {
    expect(dnsSetup("yjo-brand.shop", routing, [], { id: "namecheap", alias: false }).routing.map((r) => [r.type, r.name])).toEqual([
      ["ALIAS", "@"],
      ["CNAME", "www"],
    ]);
    expect(dnsSetup("yjo-brand.shop", routing, [], { id: "cloudflare", alias: false }).routing.map((r) => [r.type, r.name])).toEqual([
      ["CNAME", "@"],
      ["CNAME", "www"],
    ]);
    const other = dnsSetup("yjo-brand.shop", routing, [], { id: "other", alias: true });
    expect(other.routing[0]?.type).toBe("ALIAS");
    expect(other.forwardRoot).toBe(false);
  });

  it("keeps Vercel rows' records unchanged for every host", () => {
    const vercel = vercelRoutingRecords("faster-eg.com");
    for (const g of REGISTRAR_GUIDES) {
      const setup = dnsSetup("faster-eg.com", vercel, [], { id: g.id, alias: false });
      expect(setup.routing.map((r) => [r.type, r.name, r.value])).toEqual(vercel.map((r) => [r.type, r.name, r.value]));
      expect(setup.forwardRoot).toBe(false);
    }
  });
});

describe("dnsProgress", () => {
  it("goes validating → ready → active from the stored status", () => {
    expect(dnsProgress("pending", 2)).toBe("validating");
    expect(dnsProgress("pending", 0)).toBe("ready");
    expect(dnsProgress("failed", 0)).toBe("ready");
    expect(dnsProgress("active", 0)).toBe("active");
  });
});

describe("DNS host guides and copy", () => {
  it("has exactly one guide per DNS host, in the same order", () => {
    expect(REGISTRAR_GUIDES.map((g) => g.id)).toEqual([...DNS_HOST_IDS]);
  });

  it("falls back to the Other guide", () => {
    expect(registrarGuide(null).id).toBe("other");
    expect(registrarGuide("godaddy").label).toBe("GoDaddy");
  });

  it("has the step, progress and picker texts in Arabic and English", () => {
    for (const messages of [en, ar]) {
      const cd = messages.settings.customDomain as unknown as Record<string, Record<string, unknown>>;
      for (const p of DNS_PROGRESS_STEPS) expect(cd.progress?.[p], p).toBeTruthy();
      expect(Object.keys(cd.phase ?? {}).sort()).toEqual(["forward", "route", "verify"]);
      for (const k of ["label", "hint", "aliasSwitch", "other"]) expect(cd.guide?.[k], k).toBeTruthy();
    }
    expect(Object.keys(en.settings.customDomain.phase.forward).sort()).toEqual(Object.keys(ar.settings.customDomain.phase.forward).sort());
    expect(Object.keys(en.settings.customDomain.phase.route).sort()).toEqual(Object.keys(ar.settings.customDomain.phase.route).sort());
  });
});
