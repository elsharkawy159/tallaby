import { describe, expect, it } from "vitest";
import {
  DOCS_BUNDLE_VERSION,
  DOCS_KNOWLEDGE_BODY_MAX,
  docsPageByPath,
  docsPagePaths,
  docsPathsForDashboardPage,
  docsQuestionConcepts,
  findDocsForQuestion,
} from "./docs-knowledge.server";

const paths = (question: string, locale: "ar" | "en", pagePath?: string) =>
  findDocsForQuestion({ question, locale, pagePath }).map((page) => page.path);

describe("findDocsForQuestion", () => {
  it.each([
    ["كيف أضيف كوبون؟", "ar", "/marketing/coupons"],
    ["ازاي اعمل كود خصم", "ar", "/marketing/coupons"],
    ["فين الأوردرات", "ar", "/orders/manage-orders"],
    ["إزاي أربط الدومين بتاعي", "ar", "/start/custom-domain"],
    ["كيف أشحن الرصيد", "ar", "/payments/wallet"],
    ["ازاي اغير الثيم", "ar", "/design/choose-a-theme"],
    ["كيف أضيف منتج جديد", "ar", "/products/add-products"],
    ["how do I connect my domain", "en", "/start/custom-domain"],
    ["Where are coupons in the dashboard?", "en", "/marketing/coupons"],
    ["How do I add a new product?", "en", "/products/add-products"],
    ["how to set up shipping zones", "en", "/orders/shipping"],
    ["payment methods", "en", "/payments/payment-methods"],
    ["طلبي بكام؟", "ar", "/payments/plans"],
    ["what is Tallaby?", "en", "/start/what-is-tallaby"],
  ] as const)("%s → %s", (question, locale, expected) => {
    expect(paths(question, locale)[0]).toBe(expected);
  });

  it("returns at most `limit` pages, 3 by default", () => {
    expect(paths("how do I add a product", "en")).toHaveLength(3);
    expect(findDocsForQuestion({ question: "product", locale: "en", limit: 1 })).toHaveLength(1);
  });

  it("returns nothing for words no page has", () => {
    expect(paths("asdkjhqwe zzxqvb", "en")).toEqual([]);
    expect(paths("قثصضشسي", "ar")).toEqual([]);
    expect(paths("", "en")).toEqual([]);
  });

  it("returns nothing when only verbs match or the topic words are passing mentions", () => {
    expect(paths("write me a poem", "en")).toEqual([]);
    expect(paths("who won the match", "en")).toEqual([]);
    expect(paths("what's the weather", "en")).toEqual([]);
  });

  it("reads joined Arabic prefixes and plurals", () => {
    expect(paths("اعمل تصنيفات للمنتجات ازاي", "ar")).toContain("/products/categories");
    expect(paths("فين اكتب سياسة الاسترجاع للمتجر", "ar")).toContain("/settings/policies");
  });

  it("puts seller pages before the API pages unless the question is about the API", () => {
    expect(paths("how do I create a discount code", "en")[0]).toBe("/marketing/coupons");
    expect(paths("coupons api", "en")[0]).toBe("/developers/coupons");
  });

  it("boosts the guide of the dashboard page the seller is on", () => {
    const question = "how do I add a product";
    expect(paths(question, "en")[0]).toBe("/products/add-products");
    expect(paths(question, "en", "/en/stores/3f1c/products/add/from-file")[0]).toBe("/products/import-products");
  });

  it("answers a question with no topic words with the current page's guide only", () => {
    expect(paths("how do I make one?", "en", "/ar/coupons")).toEqual(["/marketing/coupons"]);
    expect(paths("how do I make one?", "en")).toEqual([]);
  });

  it("caps each body at a paragraph", () => {
    const pages = docsPagePaths("en");
    for (const path of pages) {
      const page = docsPageByPath("en", path)!;
      expect(page.body.length).toBeLessThanOrEqual(DOCS_KNOWLEDGE_BODY_MAX);
    }
  });
});

describe("docsPathsForDashboardPage", () => {
  it("maps a dashboard path, with a locale and a store id, to its guide", () => {
    expect(docsPathsForDashboardPage("/ar/stores/3f1c/products")).toEqual(["/products/edit-many-products"]);
    expect(docsPathsForDashboardPage("/en/stores/3f1c/shipping?tab=zones")).toEqual(["/orders/shipping"]);
    expect(docsPathsForDashboardPage("/coupons")).toEqual(["/marketing/coupons"]);
    expect(docsPathsForDashboardPage("/ar")).toEqual(["/start/dashboard-tour"]);
    expect(docsPathsForDashboardPage("/wallet/transactions")).toEqual(["/payments/wallet"]);
  });

  it("falls back to the nearest parent page, never to Home", () => {
    expect(docsPathsForDashboardPage("/stores/3f1c/products/42/edit")).toEqual(["/products/edit-many-products"]);
    expect(docsPathsForDashboardPage("/nothing/here")).toEqual([]);
  });
});

describe("docsQuestionConcepts", () => {
  it("drops question words and groups synonyms, top-up before shipping", () => {
    const concepts = docsQuestionConcepts("كيف أشحن الرصيد؟");
    expect(concepts[0]!.terms).toContain("wallet");
    expect(concepts.some((concept) => concept.terms.includes("shipping"))).toBe(false);
    expect(docsQuestionConcepts("شحن الرصيد")).toHaveLength(1);
    expect(docsQuestionConcepts("how do I")).toEqual([]);
  });
});

describe("docs pages by path", () => {
  it("finds a page in both languages and ignores a #heading", () => {
    expect(docsPageByPath("en", "/marketing/coupons")?.title).toBeTruthy();
    expect(docsPageByPath("ar", "/marketing/coupons#anything")?.path).toBe("/marketing/coupons");
    expect(docsPageByPath("en", "/marketing/nope")).toBeNull();
    expect(docsPagePaths("ar").has("/start/custom-domain")).toBe(true);
    expect(DOCS_BUNDLE_VERSION).toMatch(/^[0-9a-f]{64}$/);
  });
});
