import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SELL_ON_TALLABY_URL,
  souqCategoryHref,
  souqHref,
  souqImageUrl,
  souqProductHref,
  souqStoreHref,
  storeProductUrl,
} from "./souq-links.lib";
import { PRODUCT_IMAGE_FALLBACK } from "@/lib/utils";

describe("souqHref", () => {
  it("leaves Arabic unprefixed and prefixes English", () => {
    expect(souqHref("ar", "/c/x")).toBe("/c/x");
    expect(souqHref("en", "/c/x")).toBe("/en/c/x");
  });
  it("maps the root path", () => {
    expect(souqHref("ar", "/")).toBe("/");
    expect(souqHref("en", "/")).toBe("/en");
  });
  it("adds a query string only when there are params", () => {
    expect(souqHref("ar", "/c/x", new URLSearchParams("sort=newest"))).toBe("/c/x?sort=newest");
    expect(souqHref("en", "/c/x", new URLSearchParams())).toBe("/en/c/x");
  });
});

describe("souq entity links", () => {
  it("builds category and store links", () => {
    expect(souqCategoryHref("ar", "fashion")).toBe("/c/fashion");
    expect(souqStoreHref("en", "ward")).toBe("/en/s/ward");
  });
  it("encodes the product slug", () => {
    expect(souqProductHref("ar", "ward", "فستان-أحمر")).toBe(`/p/ward/${encodeURIComponent("فستان-أحمر")}`);
    expect(souqProductHref("en", "ward", "a b")).toBe("/en/p/ward/a%20b");
  });
});

describe("storeProductUrl", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
  afterEach(() => vi.unstubAllEnvs());

  it("uses the store subdomain", () => {
    expect(storeProductUrl({ subdomain: "ward", customDomain: null, defaultLocale: "ar" }, "x", "ar")).toBe(
      "https://ward.tallaby.com/products/x",
    );
  });
  it("prefers the custom domain", () => {
    expect(storeProductUrl({ subdomain: "ward", customDomain: "ward.com", defaultLocale: "ar" }, "x", "ar")).toBe(
      "https://ward.com/products/x",
    );
  });
  it("prefixes the non-default locale", () => {
    expect(storeProductUrl({ subdomain: "ward", customDomain: null, defaultLocale: "ar" }, "x", "en")).toBe(
      "https://ward.tallaby.com/en/products/x",
    );
  });
  it("encodes the slug", () => {
    expect(storeProductUrl({ subdomain: "ward", customDomain: null, defaultLocale: "ar" }, "a b", "ar")).toBe(
      "https://ward.tallaby.com/products/a%20b",
    );
  });
});

describe("souqImageUrl", () => {
  it("falls back when there is no image", () => {
    expect(souqImageUrl(null)).toBe(PRODUCT_IMAGE_FALLBACK);
    expect(souqImageUrl("")).toBe(PRODUCT_IMAGE_FALLBACK);
  });
  it("resolves a key to a public URL", () => {
    expect(souqImageUrl("s1/a.jpg")).toContain("s1/a.jpg");
  });
});

describe("SELL_ON_TALLABY_URL", () => {
  it("points at the dashboard sign-up", () => {
    expect(SELL_ON_TALLABY_URL).toMatch(/^https?:\/\/.+\/signup$/);
  });
});
