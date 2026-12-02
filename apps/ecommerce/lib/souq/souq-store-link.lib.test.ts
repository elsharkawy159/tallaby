import { describe, expect, it } from "vitest";
import { parseCampaignTouch } from "@workspace/lib/campaigns/utm";
import { souqStoreLink, souqVariantLink } from "./souq-store-link.lib";

const ATTRIBUTION = "ref=souq&utm_source=tallaby_souq&utm_medium=marketplace";

describe("souqStoreLink", () => {
  it("adds the Souq attribution to a store URL", () => {
    expect(souqStoreLink("https://ward.tallaby.com/products/mug")).toBe(`https://ward.tallaby.com/products/mug?${ATTRIBUTION}`);
    expect(souqStoreLink("https://ward.com")).toBe(`https://ward.com/?${ATTRIBUTION}`);
    expect(souqStoreLink("https://ward.com/en")).toBe(`https://ward.com/en?${ATTRIBUTION}`);
  });

  it("keeps other parameters and the hash, and replaces its own keys", () => {
    expect(souqStoreLink("https://ward.com/products/mug?variant=2&utm_source=fb#reviews")).toBe(
      `https://ward.com/products/mug?variant=2&utm_source=tallaby_souq&ref=souq&utm_medium=marketplace#reviews`,
    );
  });

  it("keeps an encoded Arabic slug readable by the store", () => {
    const url = `https://ward.com/products/${encodeURIComponent("كوب")}`;
    expect(souqStoreLink(url)).toBe(`${url}?${ATTRIBUTION}`);
  });

  it("leaves anything but an absolute http(s) URL alone", () => {
    for (const value of ["/products/mug", "javascript:alert(1)", "not a url"]) expect(souqStoreLink(value)).toBe(value);
  });

  it("is what the store's first-touch capture records (F-26a)", () => {
    const url = new URL(souqStoreLink("https://ward.com/products/mug"));
    const touch = parseCampaignTouch({
      search: url.search,
      pathname: url.pathname,
      referrer: "https://souq.tallaby.com/p/ward/mug",
      ownHost: url.hostname,
      now: new Date("2026-12-01T00:00:00Z"),
    });
    expect(touch).toMatchObject({ source: "tallaby_souq", medium: "marketplace", referrerHost: "souq.tallaby.com" });
  });
});

describe("souqVariantLink", () => {
  it("opens the store page on the chosen variant and keeps the attribution", () => {
    const link = souqStoreLink("https://ward.com/products/mug");
    expect(souqVariantLink(link, "v-1")).toBe(`https://ward.com/products/mug?${ATTRIBUTION}&variant=v-1`);
  });
  it("sends nothing without a variant, and leaves a non-URL alone", () => {
    expect(souqVariantLink("https://ward.com/products/mug", null)).toBe("https://ward.com/products/mug");
    expect(souqVariantLink("/products/mug", "v-1")).toBe("/products/mug");
  });
});
