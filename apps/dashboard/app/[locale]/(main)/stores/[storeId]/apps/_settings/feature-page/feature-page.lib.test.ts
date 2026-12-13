import { describe, expect, it } from "vitest";
import type { AppFeaturePage } from "@workspace/apps";
import { openStoreHref } from "@/lib/stores/open-store.lib";
import { FEATURE_PAGE_HREFS, featurePageHref, featurePageLinkHref, isAccountLevelFeaturePage } from "./feature-page.lib";

const STORE = "22222222-2222-4222-8222-222222222222";
const SELECTED = "33333333-3333-4333-8333-333333333333";
const en = (path: string) => `/en${path}`;

const ACCOUNT_LEVEL: AppFeaturePage[] = [
  "coupons",
  "automatic_discounts",
  "email_campaigns",
  "catalog_share",
  "newsletter_subscribers",
  "reviews",
];
const pages = Object.keys(FEATURE_PAGE_HREFS) as AppFeaturePage[];

describe("feature page links", () => {
  it("knows which pages are account-level", () => {
    expect(pages.filter((page) => isAccountLevelFeaturePage(page, STORE)).sort()).toEqual([...ACCOUNT_LEVEL].sort());
  });

  it("never sends a ?store= the pages ignore", () => {
    for (const page of pages) expect(featurePageHref(page, STORE)).not.toContain("store=");
  });

  // Under their store since F-145d: no open-store route needed.
  it("links Not completed and Customers straight to the tile's store", () => {
    expect(featurePageLinkHref("missed_orders", STORE, SELECTED, en)).toBe(`/stores/${STORE}/orders/missed`);
    expect(featurePageLinkHref("customers", STORE, SELECTED, en)).toBe(`/stores/${STORE}/customers`);
  });

  it("opens an account-level page for the tile's store through the open-store route", () => {
    for (const page of ACCOUNT_LEVEL) {
      expect(featurePageLinkHref(page, STORE, SELECTED, en)).toBe(openStoreHref(STORE, en(featurePageHref(page, STORE))));
    }
  });

  it("links an account-level page directly when the tile's store is already selected", () => {
    expect(featurePageLinkHref("coupons", STORE, STORE, en)).toBe("/coupons");
  });

  it("keeps store-scoped pages on the tile's store", () => {
    for (const page of pages.filter((p) => !ACCOUNT_LEVEL.includes(p))) {
      const href = featurePageLinkHref(page, STORE, SELECTED, en);
      expect(href.startsWith(`/stores/${STORE}/`)).toBe(true);
    }
  });
});
