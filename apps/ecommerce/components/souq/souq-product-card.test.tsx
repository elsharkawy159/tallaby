import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

const lang = vi.hoisted(() => ({ current: "en" as "ar" | "en" }));

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    // The card renders in the locale the test names (lang.current).
    useTranslations: (namespace: string) =>
      actual.createTranslator({ locale: lang.current, messages: lang.current === "ar" ? ar : en, namespace } as never),
  };
});

const { SouqProductCardView } = await import("./souq-product-card");

const base: SouqProductCard = {
  id: "p1",
  storeId: "s1",
  storeName: "Ward",
  storeSubdomain: "ward",
  slug: "red-dress",
  name: "Red dress",
  imageKey: "seller/photo.jpg",
  price: 80,
  listPrice: 100,
  discountPercent: 20,
  rating: 4.5,
  reviewCount: 12,
  inStock: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  orderCount30d: 0,
};

const render = (card: Partial<SouqProductCard>, locale: "ar" | "en" = "en", eager = false) => {
  lang.current = locale;
  return renderToStaticMarkup(<SouqProductCardView card={{ ...base, ...card }} locale={locale} sizes="160px" eager={eager} />);
};

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

describe("SouqProductCardView", () => {
  it("labels the rating on an element allowed to carry a label (role img)", () => {
    expect(render({})).toMatch(/<p[^>]*role="img"[^>]*aria-label="[^"]*4\.5[^"]*"/);
  });
  it("shows the red discount badge, the struck list price and the saving", () => {
    const html = render({});
    expect(html).toContain("−20%");
    expect(html).toContain("bg-(--souq-sale)");
    const struck = html.slice(html.indexOf("<del"), html.indexOf("</del>"));
    expect(struck).toContain("Was EGP 100");
    expect(html).toContain("Save EGP 20");
  });
  it("shows no badge, old price or saving without a sale", () => {
    const html = render({ listPrice: null, discountPercent: null });
    expect(html).not.toContain("−");
    expect(html).not.toContain("<del");
    expect(html).not.toContain("Save");
  });
  it("prints prices as «80 جنيه» in Arabic and EGP 80 in English, in ink, not teal", () => {
    const priceOf = (html: string) => {
      const start = html.indexOf("data-souq-price");
      return html.slice(start, html.indexOf("</span></span>", start)).replace(/<[^>]+>/g, "");
    };
    const en = render({});
    expect(priceOf(en)).toContain("EGP 80");
    expect(en).not.toContain("text-primary");
    const ar = render({}, "ar");
    expect(priceOf(ar)).toContain("80 جنيه");
    expect(ar).toContain("وفّر 20 جنيه");
    expect(ar).not.toContain("EGP");
  });
  it("says who sells it, linking the Souq store page, with the name isolated", () => {
    const en = render({});
    expect(en).toContain("Sold by <a");
    expect(en).toContain('href="/en/s/ward"');
    expect(en).toContain("<bdi>Ward</bdi></a>");
    const ar = render({ storeName: "Hossam.voltix" }, "ar");
    expect(ar).toContain("يباع من <a");
    expect(ar).toContain('href="/s/ward"');
    expect(ar).toContain("<bdi>Hossam.voltix</bdi></a>");
  });
  it("shows the monthly orders only from 10, rounded down", () => {
    expect(render({ orderCount30d: 9 })).not.toContain("this month");
    expect(render({ orderCount30d: 10 })).toContain("10+ orders this month");
    expect(render({ orderCount30d: 137 })).toContain("100+ orders this month");
    expect(render({ orderCount30d: 137 })).not.toContain("137");
    expect(render({ orderCount30d: 10 }, "ar")).toContain("+10 طلبات هذا الشهر");
    expect(render({ orderCount30d: 57 }, "ar")).toContain("+50 طلبًا هذا الشهر");
    expect(render({ orderCount30d: 120 }, "ar")).toContain("+100 طلب هذا الشهر");
  });
  it("has a small add button to the product page, not the old full-width button", () => {
    const html = render({});
    const add = html.match(/<a [^>]*aria-label="Add to cart: Red dress"[^>]*>/)?.[0] ?? "";
    expect(add).toContain('href="/en/p/ward/red-dress"');
    expect(add).toContain("rounded-full");
    expect(html).not.toContain("Add to cart ↗");
    expect(render({ inStock: false })).not.toContain('aria-label="Add to cart');
  });
  it("hands a product with nothing to choose to the store's cart (F-118e), in a new tab, nofollow", () => {
    const add = render({ quickAdd: true }).match(/<a [^>]*aria-label="Add to cart: Red dress"[^>]*>/)?.[0] ?? "";
    expect(add).toContain('href="/en/go?s=ward&amp;p=red-dress&amp;q=1"');
    expect(add).toContain('target="_blank"');
    expect(add).toMatch(/rel="nofollow noopener"/);
    expect(add).toContain("rounded-full");
    // A choice to make (quickAdd false or missing): the Souq product page, same tab.
    const chooseFirst = render({ quickAdd: false }).match(/<a [^>]*aria-label="Add to cart: Red dress"[^>]*>/)?.[0] ?? "";
    expect(chooseFirst).toContain('href="/en/p/ward/red-dress"');
    expect(chooseFirst).not.toContain("_blank");
    expect(render({ quickAdd: true, inStock: false })).not.toContain("/go?");
  });
  it("shows no stars without a rating", () => {
    expect(render({ rating: null })).not.toContain("lucide-star");
    expect(render({})).toContain("lucide-star");
  });
  it("labels out-of-stock cards and greys the photo", () => {
    expect(render({ inStock: false })).toContain("Out of stock");
    expect(render({ inStock: false })).toContain("grayscale");
    expect(render({})).not.toContain("Out of stock");
  });
  it("gives the name its own direction (an Arabic name on an English page and the reverse)", () => {
    expect(render({ name: "طقم سرير قطن" }, "en")).toMatch(/<a[^>]*dir="auto"[^>]*>طقم سرير قطن<\/a>/);
    expect(render({ name: "Cotton bed set" }, "ar")).toMatch(/<a[^>]*dir="auto"[^>]*>Cotton bed set<\/a>/);
  });

  it("renders a very long name, clamped by class", () => {
    const html = render({ name: "x".repeat(300) });
    expect(html).toContain("x".repeat(300));
    expect(html).toContain("line-clamp-2");
  });
  it("shows the grey placeholder, not an image, without a usable key", () => {
    for (const imageKey of [null, "", "https://artisanalscent"]) {
      const html = render({ imageKey });
      expect(html).toContain("data-souq-placeholder");
      expect(html).not.toContain("<img");
    }
  });
  it("serves the photo through the optimizer with the slot sizes, lazy by default", () => {
    const html = render({});
    expect(html).toContain("/_next/image?url=");
    expect(html).toContain(encodeURIComponent("public/products/seller/photo.jpg"));
    expect(html).toContain('sizes="160px"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain("fetchPriority");
  });
  it("loads an LCP card eagerly with high priority", () => {
    const html = render({}, "en", true);
    expect(html).toContain('loading="eager"');
    expect(html).toMatch(/fetchpriority="high"/i);
  });
  it("links to the Souq product page per locale", () => {
    expect(render({}, "ar")).toContain('href="/p/ward/red-dress"');
    expect(render({}, "en")).toContain('href="/en/p/ward/red-dress"');
  });
});
