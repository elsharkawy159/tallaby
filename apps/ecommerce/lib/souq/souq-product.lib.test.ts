import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Product } from "@/components/product-page/product-page.types";
import { souqProductView } from "./souq-product.lib";

const NOW = Date.parse("2026-12-01T12:00:00Z");

const product = (overrides: Record<string, unknown> = {}) =>
  ({
    id: "p1",
    title: "Red dress",
    status: "active",
    trackStock: true,
    quantity: "10",
    minOrderQuantity: 1,
    maxOrderQuantity: null,
    price: { base: 100, list: 100, final: 100 },
    images: ["seller/a.jpg", { url: "seller/b.jpg" }],
    bulletPoints: ["Size: M", "", 4],
    descriptionHtml: "<p>Soft</p>",
    averageRating: 4.5,
    reviewCount: 2,
    reviews: [{ rating: 5 }, { rating: 4 }],
    productVariants: [],
    ...overrides,
  }) as unknown as Product;

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

describe("souqProductView", () => {
  it("keeps only usable photos, so a broken import shows the placeholder", () => {
    const split = souqProductView(product({ images: ["https://artisanalscent", "com/wp-content/uploads/2026/01/375x500", "jpg"] }), "en", NOW);
    expect(split.images).toEqual([]);
    const mixed = souqProductView(product({ images: ["https://artisanalscent", "seller/a.jpg", "seller/a.jpg"] }), "en", NOW);
    expect(mixed.images).toEqual([{ src: expect.stringContaining("/products/seller/a.jpg"), optimized: true }]);
  });
  it("keeps only public fields and string bullet points", () => {
    const view = souqProductView(product({ sellerId: "secret-seller" }), "en", NOW);
    expect(JSON.stringify(view)).not.toContain("secret-seller");
    expect(view.bulletPoints).toEqual(["Size: M"]);
    expect(view.images).toHaveLength(2);
    expect(view.rating).toEqual({ average: 4.5, count: 2, stars: [1, 1, 0, 0, 0] });
  });

  it("drops a sale whose end has passed", () => {
    const ended = souqProductView(product({ price: { base: 200, list: 200, final: 150, discountEndsAt: "2026-11-30T00:00:00Z" } }), "en", NOW);
    expect(ended.options[0]).toMatchObject({ price: 200, listPrice: null, discountPercent: null });
    const live = souqProductView(product({ price: { base: 200, list: 200, final: 150, discountEndsAt: "2026-12-02T00:00:00Z" } }), "en", NOW);
    expect(live.options[0]).toMatchObject({ price: 150, listPrice: 200, discountPercent: 25 });
  });

  it("reads stock as the store does: out, only N left, in stock, unlimited", () => {
    expect(souqProductView(product({ quantity: "0" }), "en", NOW).options[0]!.stock).toEqual({ kind: "out" });
    expect(souqProductView(product({ quantity: "3" }), "en", NOW).options[0]!.stock).toEqual({ kind: "low", count: 3 });
    expect(souqProductView(product(), "en", NOW).options[0]!.stock).toEqual({ kind: "in" });
    const unlimited = souqProductView(product({ trackStock: false, quantity: "0" }), "en", NOW).options[0]!;
    expect(unlimited).toMatchObject({ stock: { kind: "in" }, maxQuantity: null });
  });

  it("is out of stock when all stock is below the minimum", () => {
    const view = souqProductView(product({ quantity: "2", minOrderQuantity: 3 }), "en", NOW);
    expect(view.minQuantity).toBe(3);
    expect(view.options[0]!.stock).toEqual({ kind: "out" });
  });

  it("gives one option per variant and picks the default one", () => {
    const view = souqProductView(
      product({
        productVariants: [
          { id: "v1", position: 1, option1: "Color: Red", stock: 0, price: { final: 100 }, isDefault: false },
          { id: "v2", position: 2, option1: "Color: Blue", option2: "Size: M", stock: 4, price: { final: 90 }, isDefault: true },
        ],
      }),
      "en",
      NOW,
    );
    expect(view.options.map((o) => o.label)).toEqual(["Red", "Blue / M"]);
    expect(view.defaultOptionIndex).toBe(1);
    expect(view.options[0]!.stock).toEqual({ kind: "out" });
    expect(view.options[1]).toMatchObject({ price: 90, stock: { kind: "low", count: 4 }, maxQuantity: 4 });
  });

  it("gives each variant its own photos; the product photos stay the gallery's default", () => {
    const view = souqProductView(
      product({
        productVariants: [
          { id: "v1", position: 1, option1: "Color: Red", stock: 3, price: { final: 100 }, images: ["seller/red.jpg", "https://bad"] },
          { id: "v2", position: 2, option1: "Color: Blue", stock: 3, price: { final: 100 } },
        ],
      }),
      "en",
      NOW,
    );
    expect(view.images.map((i) => i.src)).toEqual([expect.stringContaining("seller/a.jpg"), expect.stringContaining("seller/b.jpg")]);
    expect(view.options[0]!.images).toEqual([{ src: expect.stringContaining("/products/seller/red.jpg"), optimized: true }]);
    expect(view.options[1]!.images).toEqual([]);
  });

  it("uses the variant photos as the default gallery when the product has none", () => {
    const view = souqProductView(
      product({ images: [], productVariants: [{ id: "v1", position: 1, option1: "Red", stock: 3, price: { final: 100 }, imageUrl: "seller/red.jpg" }] }),
      "en",
      NOW,
    );
    expect(view.images).toEqual([{ src: expect.stringContaining("seller/red.jpg"), optimized: true }]);
  });
});
