import { describe, expect, it } from "vitest";
import { docsPageByPath, docsPagePaths } from "@workspace/lib/docs/docs-knowledge/server";
import {
  MATE_CHIP_PAGES,
  MATE_HEALTH_QUESTION_ID,
  MATE_HOME_ROUTE,
  MATE_MAX_CHIPS,
  MATE_READY_QUESTIONS,
  isKnownMateRoute,
  mateChipPage,
  mateReadyLinks,
  mateReadyQuestionsFor,
} from "./mate-ready-questions.lib";

const STORE = "0b6f8f0e-3c1a-4d2b-9a7e-1f2e3d4c5b6a";

describe("Tallaby Mate ready questions", () => {
  it("has about 40 questions with unique ids", () => {
    const ids = MATE_READY_QUESTIONS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(35);
  });

  it("links every question to a docs page that exists in both languages", () => {
    const ar = docsPagePaths("ar");
    const en = docsPagePaths("en");
    for (const entry of MATE_READY_QUESTIONS) {
      expect(ar.has(entry.docsPath), `${entry.id}: ${entry.docsPath} (ar)`).toBe(true);
      expect(en.has(entry.docsPath), `${entry.id}: ${entry.docsPath} (en)`).toBe(true);
    }
  });

  it("gives every question its docs page's real title in both languages (the Sources tooltip)", () => {
    for (const entry of MATE_READY_QUESTIONS) {
      expect(entry.sourceTitle.ar, `${entry.id} (ar)`).toBe(docsPageByPath("ar", entry.docsPath)?.title);
      expect(entry.sourceTitle.en, `${entry.id} (en)`).toBe(docsPageByPath("en", entry.docsPath)?.title);
    }
  });

  it("names only real dashboard pages", () => {
    for (const page of MATE_CHIP_PAGES) expect(isKnownMateRoute(page), page).toBe(true);
    for (const entry of MATE_READY_QUESTIONS) {
      for (const page of entry.pages) expect((MATE_CHIP_PAGES as readonly string[]).includes(page), `${entry.id}: ${page}`).toBe(true);
      if (entry.pageRoute) expect(isKnownMateRoute(entry.pageRoute), `${entry.id}: ${entry.pageRoute}`).toBe(true);
    }
  });

  it("gives Home exactly 4 chips and every other page 2 to 4", () => {
    for (const page of MATE_CHIP_PAGES) {
      const count = MATE_READY_QUESTIONS.filter((entry) => entry.pages.includes(page)).length;
      if (page === MATE_HOME_ROUTE) expect(count, page).toBe(4);
      else {
        expect(count, page).toBeGreaterThanOrEqual(2);
        expect(count, page).toBeLessThanOrEqual(MATE_MAX_CHIPS);
      }
    }
  });

  it("puts the store health chip on Home, with no written answer", () => {
    const home = mateReadyQuestionsFor("/ar").map((entry) => entry.id);
    expect(home).toContain(MATE_HEALTH_QUESTION_ID);
    const health = MATE_READY_QUESTIONS.find((entry) => entry.id === MATE_HEALTH_QUESTION_ID)!;
    expect(health.health).toBe(true);
    expect(health.pageRoute).toBeUndefined();
  });

  it("writes every answer in Arabic and English, short and with the name in Latin letters", () => {
    for (const entry of MATE_READY_QUESTIONS) {
      for (const text of [entry.question.ar, entry.question.en]) expect(text.trim().length, entry.id).toBeGreaterThan(5);
      if (!entry.health) {
        expect(entry.answer.ar.trim().length, entry.id).toBeGreaterThan(20);
        expect(entry.answer.en.trim().length, entry.id).toBeGreaterThan(20);
        expect(entry.answer.en.length, entry.id).toBeLessThanOrEqual(600);
      }
      for (const text of [entry.question.ar, entry.answer.ar]) {
        expect(text, entry.id).not.toMatch(/ميت/);
        expect(text, entry.id).not.toMatch(/دومين|إيميل|موبايل|السحب والإفلات/);
      }
    }
  });

  it("matches pages like the server does, with the nearest parent and Home as fallbacks", () => {
    expect(mateChipPage("/")).toBe("/");
    expect(mateChipPage("/ar")).toBe("/");
    // Coupons are under the store since F-145d; the old address is a redirect with no chips of its own.
    expect(mateChipPage(`/en/stores/${STORE}/coupons`)).toBe("/stores/[storeId]/coupons");
    expect(mateChipPage("/ar/coupons?tab=1")).toBe("/");
    expect(mateChipPage(`/ar/stores/${STORE}/products/inventory`)).toBe("/stores/[storeId]/products");
    expect(mateChipPage(`/ar/stores/${STORE}/settings/domain`)).toBe("/stores/[storeId]/settings/domain");
    expect(mateChipPage(`/en/stores/${STORE}/website/pages`)).toBe("/stores/[storeId]/website");
    expect(mateChipPage("/wallet/transactions")).toBe("/wallet");
    expect(mateChipPage("/settings/plan")).toBe("/");
    expect(mateReadyQuestionsFor(`/ar/stores/${STORE}/orders`)).toHaveLength(4);
    expect(mateChipPage(`/en/stores/${STORE}/orders/missed`)).toBe("/stores/[storeId]/orders");
  });

  it("builds the page link with the store and the guide in the seller's language", () => {
    const entry = MATE_READY_QUESTIONS.find((item) => item.id === "add-product")!;
    expect(mateReadyLinks(entry, { locale: "ar", storeId: STORE })).toEqual([
      { kind: "page", href: `/stores/${STORE}/products/add`, docsPath: "/products/add-products" },
      { kind: "docs", href: expect.stringMatching(/\/ar\/products\/add-products$/), title: "إضافة منتج" },
    ]);
    // A store page needs a store: only the guide without one.
    expect(mateReadyLinks(entry, { locale: "en", storeId: null })).toEqual([
      { kind: "docs", href: expect.stringMatching(/[^r]\/products\/add-products$/), title: "Add a product" },
    ]);
    const coupons = MATE_READY_QUESTIONS.find((item) => item.id === "where-coupons")!;
    expect(mateReadyLinks(coupons, { locale: "en", storeId: STORE })[0]).toEqual({ kind: "page", href: `/stores/${STORE}/coupons`, docsPath: "/marketing/coupons" });
    expect(mateReadyLinks(coupons, { locale: "en", storeId: null })[0]).toMatchObject({ kind: "docs" });
  });
});
