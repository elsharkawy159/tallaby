import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import en from "../../messages/en.json";

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace: string) => actual.createTranslator({ locale: "en", messages: en, namespace } as never),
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
};

const render = (card: Partial<SouqProductCard>, locale: "ar" | "en" = "en", eager = false) =>
  renderToStaticMarkup(<SouqProductCardView card={{ ...base, ...card }} locale={locale} sizes="160px" eager={eager} />);

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

describe("SouqProductCardView", () => {
  it("shows the discount badge and the list price", () => {
    const html = render({});
    expect(html).toContain("−20%");
    expect(html).toContain("line-through");
    expect(html).toContain("100");
  });
  it("shows no stars without a rating", () => {
    expect(render({ rating: null })).not.toContain("lucide-star");
    expect(render({})).toContain("lucide-star");
  });
  it("labels out-of-stock cards", () => {
    expect(render({ inStock: false })).toContain("Out of stock");
    expect(render({})).not.toContain("Out of stock");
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
