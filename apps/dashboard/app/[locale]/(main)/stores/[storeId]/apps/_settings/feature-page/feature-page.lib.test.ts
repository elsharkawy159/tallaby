import { describe, expect, it } from "vitest";
import type { AppFeaturePage } from "@workspace/apps";
import { FEATURE_PAGE_HREFS, featurePageHref } from "./feature-page.lib";

const STORE = "22222222-2222-4222-8222-222222222222";
const pages = Object.keys(FEATURE_PAGE_HREFS) as AppFeaturePage[];

describe("feature page links", () => {
  it("never sends a ?store= the pages ignore", () => {
    for (const page of pages) expect(featurePageHref(page, STORE)).not.toContain("store=");
  });

  // Every page is under its store since F-145d: no open-store route, no account-level page.
  it("keeps every page on the tile's store", () => {
    for (const page of pages) expect(featurePageHref(page, STORE).startsWith(`/stores/${STORE}/`)).toBe(true);
  });

  it("links the pages that moved under the store in F-145d straight to it", () => {
    expect(featurePageHref("missed_orders", STORE)).toBe(`/stores/${STORE}/orders/missed`);
    expect(featurePageHref("customers", STORE)).toBe(`/stores/${STORE}/customers`);
    expect(featurePageHref("coupons", STORE)).toBe(`/stores/${STORE}/coupons`);
    expect(featurePageHref("automatic_discounts", STORE)).toBe(`/stores/${STORE}/marketing/discounts`);
    expect(featurePageHref("email_campaigns", STORE)).toBe(`/stores/${STORE}/marketing/emails`);
    expect(featurePageHref("catalog_share", STORE)).toBe(`/stores/${STORE}/marketing/catalog`);
    expect(featurePageHref("newsletter_subscribers", STORE)).toBe(`/stores/${STORE}/subscribers`);
    expect(featurePageHref("reviews", STORE)).toBe(`/stores/${STORE}/reviews`);
  });
});
