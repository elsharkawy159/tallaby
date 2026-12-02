import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  SOUQ_DESCRIPTION_MAX,
  souqCategoryDescription,
  souqCategorySeoText,
  souqMetaDescription,
  souqShareImage,
  souqSocialMetadata,
  souqStoreDescription,
} from "./souq-meta.lib";
import { souqDefaultShareImage } from "./souq-share-image.lib";
import { souqIsolate as i } from "./souq-page.lib";

const ORIGIN = "https://souq.tallaby.com";
const STORAGE = "https://sakwqwocbccpyrmwjowq.supabase.co/storage/v1/object/public";

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

describe("souqMetaDescription", () => {
  it("flattens HTML and whitespace", () => {
    expect(souqMetaDescription("<p>Soft&nbsp;cotton</p>\n<ul><li>Two sizes</li></ul>")).toBe("Soft cotton Two sizes");
    expect(souqMetaDescription("  ")).toBeUndefined();
    expect(souqMetaDescription(null)).toBeUndefined();
  });

  it("cuts long text at a word", () => {
    const long = "word ".repeat(80);
    const out = souqMetaDescription(long)!;
    expect(out.length).toBeLessThanOrEqual(SOUQ_DESCRIPTION_MAX);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("souqCategoryDescription", () => {
  it("names the rounded count and two top stores", () => {
    expect(souqCategoryDescription({ name: "الإلكترونيات", count: 573, topStores: ["Faster", "نور", "C"] }, "ar")).toBe(
      "تسوّق 570+ منتج في الإلكترونيات من متاجر مصرية مثل Faster ونور. قارن الأسعار والعروض واطلب من المتجر مباشرة.",
    );
    expect(souqCategoryDescription({ name: "Electronics", count: 573, topStores: ["Faster", "Nour"] }, "en")).toBe(
      "Shop 570+ products in Electronics from Egyptian stores like Faster and Nour. Compare prices and deals, then order from the store directly.",
    );
  });

  it("drops the count under 10 and the stores when there are none", () => {
    expect(souqCategoryDescription({ name: "أحذية", count: 7, topStores: [] }, "ar")).toBe(
      "تسوّق منتجات أحذية من متاجر مصرية. قارن الأسعار والعروض واطلب من المتجر مباشرة.",
    );
    expect(souqCategoryDescription({ name: "Shoes", count: 7, topStores: [] }, "en")).toBe(
      "Shop Shoes from Egyptian stores. Compare prices and deals, then order from the store directly.",
    );
  });

  it("stays within the description length with long names", () => {
    const long = "x".repeat(120);
    expect(souqCategoryDescription({ name: long, count: 999, topStores: [long] }, "en").length).toBeLessThanOrEqual(SOUQ_DESCRIPTION_MAX);
  });
});

describe("souqStoreDescription", () => {
  it("uses the store's own description when it has one", () => {
    expect(souqStoreDescription({ storeName: "Ward", description: "<b>Handmade</b> mugs", count: 50, topCategories: [] }, "en")).toBe(
      "Handmade mugs",
    );
  });

  it("falls back to a template with its categories", () => {
    expect(souqStoreDescription({ storeName: "ورد", description: null, count: 123, topCategories: ["أكواب", "أطباق"] }, "ar")).toBe(
      "تسوّق 120+ منتج من ورد في أقسام مثل أكواب وأطباق على سوق طلبي. قارن الأسعار واطلب من المتجر مباشرة.",
    );
    expect(souqStoreDescription({ storeName: "Ward", description: "  ", count: 3, topCategories: [] }, "en")).toBe(
      "Shop products from Ward on Tallaby Souq. Compare prices and order from the store directly.",
    );
  });
});

describe("souqCategorySeoText", () => {
  it("builds the text below the grid from the name, count, stores and sub-categories", () => {
    const ar = souqCategorySeoText(
      { name: "الإلكترونيات", count: 573, topStores: ["Faster", "نور"], subcategories: ["هواتف", "سماعات"] },
      "ar",
    );
    expect(ar.heading).toBe(`تسوّق ${i("الإلكترونيات")} أونلاين في مصر`);
    expect(ar.paragraphs).toEqual([
      `يضم قسم ${i("الإلكترونيات")} على سوق طلبي 570+ منتج من متاجر مصرية مثل ${i("Faster")} و${i("نور")}. تجد فيه أيضًا ${i("هواتف")} و${i("سماعات")}. قارن الأسعار والعروض بين المتاجر، ثم اطلب من المتجر مباشرة، ويصلك الطلب من التاجر.`,
    ]);
    const en = souqCategorySeoText({ name: "Shoes", count: 4, topStores: [], subcategories: [] }, "en");
    expect(en).toEqual({
      heading: `Shop ${i("Shoes")} online in Egypt`,
      paragraphs: [
        `The ${i("Shoes")} department on Tallaby Souq has products from Egyptian stores. Compare prices and deals across stores, then order from the store directly, and the seller delivers your order.`,
      ],
    });
  });

  it("names at most five sub-categories", () => {
    const text = souqCategorySeoText({ name: "X", count: 50, topStores: [], subcategories: ["a", "b", "c", "d", "e", "f"] }, "en");
    expect(text.paragraphs[0]).toContain(`${i("d")} and ${i("e")}.`);
    expect(text.paragraphs[0]).not.toContain(i("f"));
  });
});

describe("souqShareImage", () => {
  it("serves a product photo through the 1200×630 share-image route on Souq", () => {
    expect(souqShareImage("s1/2026-11-27/mug.png", "products", ORIGIN)).toEqual({
      url: `${ORIGIN}/api/share-image/products/s1/2026-11-27/mug.png`,
      width: 1200,
      height: 630,
      type: "image/jpeg",
    });
  });

  it("serves a store logo or banner through the image optimizer", () => {
    expect(souqShareImage("banners/s1/b.jpg", "sellers", ORIGIN)).toEqual({
      url: `${ORIGIN}/_next/image?url=${encodeURIComponent(`${STORAGE}/sellers/banners/s1/b.jpg`)}&w=1200&q=75`,
    });
  });

  it("passes a host the optimizer refuses as-is, and gives null for no photo", () => {
    expect(souqShareImage("https://faster-eg.com/logo.png", "sellers", ORIGIN)).toEqual({ url: "https://faster-eg.com/logo.png" });
    expect(souqShareImage("https://artisanalscent", "products", ORIGIN)).toBeNull();
    expect(souqShareImage(null, "products", ORIGIN)).toBeNull();
  });
});

describe("souqSocialMetadata", () => {
  it("gives Souq's own Open Graph and a large card with an image", () => {
    const meta = souqSocialMetadata({
      locale: "ar",
      url: `${ORIGIN}/c/x`,
      title: "T",
      description: "D",
      image: { url: `${ORIGIN}/i.jpg`, width: 1200, height: 630, alt: "x" },
    });
    expect(meta.openGraph).toEqual({
      type: "website",
      siteName: "سوق طلبي",
      locale: "ar_EG",
      url: `${ORIGIN}/c/x`,
      title: "T",
      description: "D",
      images: [{ url: `${ORIGIN}/i.jpg`, width: 1200, height: 630, alt: "x" }],
    });
    expect(meta.twitter).toEqual({ card: "summary_large_image", title: "T", description: "D", images: [`${ORIGIN}/i.jpg`] });
  });

  it("falls back to the default Souq share card (absolute, with size and alt) in both languages", () => {
    const en = souqSocialMetadata({ locale: "en", title: "T" });
    const card = souqDefaultShareImage("en");
    expect(card.url.startsWith("http://souq.") || card.url.startsWith("https://souq.")).toBe(true);
    expect(card.url.endsWith("/en/og-image")).toBe(true);
    expect(en.openGraph).toEqual({
      type: "website",
      siteName: "Tallaby Souq",
      locale: "en_US",
      title: "T",
      images: [{ url: card.url, width: 1200, height: 630, type: "image/png", alt: card.alt }],
    });
    expect(en.twitter).toEqual({ card: "summary_large_image", title: "T", images: [card.url] });
    const ar = souqSocialMetadata({ locale: "ar", title: "T" });
    const arCard = souqDefaultShareImage("ar");
    expect(arCard.url.endsWith("/og-image") && !arCard.url.endsWith("/en/og-image")).toBe(true);
    expect((ar.openGraph as { images: unknown[] }).images).toEqual([
      { url: arCard.url, width: 1200, height: 630, type: "image/png", alt: arCard.alt },
    ]);
  });
});
