import { describe, expect, it } from "vitest";
import type { Product } from "@/components/product-page/product-page.types";
import { productBreadcrumb, productInStock, productJsonLdInput } from "./product-jsonld.lib";

const product = (over: Record<string, unknown> = {}) =>
  ({
    id: "p1",
    title: "Mug",
    slug: "mug",
    description: "A mug",
    status: "active",
    trackStock: true,
    quantity: 3,
    price: { final: 80, list: 100 },
    images: ["a.jpg"],
    brand: null,
    category: { id: "c1", name: "Kitchen", nameAr: "مطبخ", slug: "kitchen" },
    productVariants: [],
    reviews: [],
    ...over,
  }) as unknown as Product;

describe("productInStock", () => {
  it("follows the product's stock, variant stock and untracked stock", () => {
    expect(productInStock(product())).toBe(true);
    expect(productInStock(product({ quantity: 0 }))).toBe(false);
    expect(productInStock(product({ quantity: 0, trackStock: false }))).toBe(true);
    expect(productInStock(product({ status: "draft" }))).toBe(false);
    expect(productInStock(product({ quantity: 9, productVariants: [{ id: "v1", stock: 0 }, { id: "v2", stock: 0 }] }))).toBe(false);
    expect(productInStock(product({ quantity: 0, productVariants: [{ id: "v1", stock: 0 }, { id: "v2", stock: 2 }] }))).toBe(true);
  });
});

describe("productJsonLdInput", () => {
  it("takes the shown price with its compare-at price and maps reviews", () => {
    const input = productJsonLdInput(
      product({
        reviews: [
          { rating: 5, source: "seller", reviewerName: "Shop", user: null },
          { rating: 4, source: "customer", user: { fullName: "Mona" }, comment: "Good", createdAt: "2026-10-01" },
        ],
      }),
      "ar",
    );
    expect(input.price).toMatchObject({ final: 80, list: 100 });
    expect(input.categoryName).toBe("مطبخ");
    expect(input.inStock).toBe(true);
    expect(input.reviews).toEqual([
      expect.objectContaining({ rating: 5, source: "seller" }),
      expect.objectContaining({ rating: 4, source: "customer", authorName: "Mona", body: "Good" }),
    ]);
  });
});

describe("productBreadcrumb", () => {
  const base = { home: "https://shop.com/en", homeLabel: "Home", productUrl: "https://shop.com/en/products/mug", productTitle: "Mug" };

  it("is Home › Category › Product when the product has a store category", () => {
    expect(productBreadcrumb({ ...base, category: { key: "s 1", name: "Summer" } })).toEqual([
      { name: "Home", url: "https://shop.com/en" },
      { name: "Summer", url: "https://shop.com/en/products?category=s%201" },
      { name: "Mug", url: "https://shop.com/en/products/mug" },
    ]);
  });

  it("is Home › Main › Sub › Product for a sub-category (F-95)", () => {
    expect(
      productBreadcrumb({ ...base, category: { key: "wires", name: "Wires" }, parentCategories: [{ key: "rough", name: "Rough-in" }] }),
    ).toEqual([
      { name: "Home", url: "https://shop.com/en" },
      { name: "Rough-in", url: "https://shop.com/en/products?category=rough" },
      { name: "Wires", url: "https://shop.com/en/products?category=wires" },
      { name: "Mug", url: "https://shop.com/en/products/mug" },
    ]);
  });

  it("names every category above it, from the main one down (F-124)", () => {
    const parentCategories = ["l1", "l2", "l3", "l4"].map((key) => ({ key, name: key.toUpperCase() }));
    const trail = productBreadcrumb({ ...base, category: { key: "l5", name: "L5" }, parentCategories });
    expect(trail.map((c) => c.name)).toEqual(["Home", "L1", "L2", "L3", "L4", "L5", "Mug"]);
    expect(trail[3]!.url).toBe("https://shop.com/en/products?category=l3");
  });

  it("is Home › Product without one", () => {
    expect(productBreadcrumb(base).map((c) => c.name)).toEqual(["Home", "Mug"]);
  });
});

describe("productJsonLdInput variants", () => {
  const variant = (id: string, final: number, over: Record<string, unknown> = {}) => ({
    id,
    title: id,
    price: { final },
    stock: 0,
    option1: "Color: Red",
    option2: `Size: ${id.toUpperCase()}`,
    option3: null,
    images: [`${id}.jpg`],
    sku: `SKU-${id}`,
    isDefault: id === "s",
    position: 1,
    ...over,
  });

  it("lists variants at different prices with their own price, stock, colour, size and shipping", () => {
    const shippingFor = (price: number) => [{ "@type": "OfferShippingDetails", price }];
    const input = productJsonLdInput(
      product({ price: { final: 100 }, productVariants: [variant("s", 100, { stock: 2 }), variant("l", 150)] }),
      "en",
      { shippingFor },
    );
    expect(input.variants).toEqual([
      expect.objectContaining({ id: "s", label: "Red / S", sku: "SKU-s", color: "Red", size: "S", inStock: true, price: expect.objectContaining({ final: 100 }), images: ["s.jpg", "a.jpg"], shippingDetails: [{ "@type": "OfferShippingDetails", price: 100 }] }),
      expect.objectContaining({ id: "l", size: "L", inStock: false, price: expect.objectContaining({ final: 150 }), shippingDetails: [{ "@type": "OfferShippingDetails", price: 150 }] }),
    ]);
    // The product-level price stays the default variant's.
    expect(input.price.final).toBe(100);
    expect(input.shippingDetails).toEqual([{ "@type": "OfferShippingDetails", price: 100 }]);
  });

  it("counts untracked stock as in stock on every variant", () => {
    const input = productJsonLdInput(product({ trackStock: false, productVariants: [variant("s", 100), variant("l", 150)] }), "en");
    expect(input.variants?.every((v) => v.inStock)).toBe(true);
  });

  it("keeps one Offer for one variant or variants at one price", () => {
    expect(productJsonLdInput(product({ productVariants: [variant("s", 100)] }), "en")).not.toHaveProperty("variants");
    expect(productJsonLdInput(product({ productVariants: [variant("s", 100), variant("l", 100)] }), "en")).not.toHaveProperty("variants");
  });

  it("marks every variant out of stock on a product that isn't active", () => {
    const input = productJsonLdInput(product({ status: "draft", productVariants: [variant("s", 100, { stock: 5 }), variant("l", 150, { stock: 5 })] }), "en");
    expect(input.variants?.some((v) => v.inStock)).toBe(false);
  });
});
