import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { souqCardPhotos, souqCategoryPhoto, souqQuadTiles } from "./souq-home.lib";

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

const node = (id: string, over: Partial<SouqCategoryNode> = {}): SouqCategoryNode => ({
  id,
  parentId: null,
  slug: id,
  name: id.toUpperCase(),
  nameAr: `ar-${id}`,
  imageUrl: null,
  image: { key: `seller/${id}.jpg`, bucket: "products" },
  directCount: 1,
  totalCount: 1,
  children: [],
  ...over,
});

const card = (id: string, over: Partial<SouqProductCard> = {}): SouqProductCard => ({
  id,
  storeId: "s1",
  storeName: "Ward",
  storeSubdomain: "ward",
  slug: `slug-${id}`,
  name: `Product ${id}`,
  imageKey: `seller/${id}.jpg`,
  price: 80,
  listPrice: null,
  discountPercent: null,
  rating: null,
  reviewCount: 0,
  inStock: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  orderCount30d: 0,
  ...over,
});

describe("souqCategoryPhoto", () => {
  it("reads a category image from its bucket and a product photo from products", () => {
    expect(souqCategoryPhoto({ image: { key: "cat.png", bucket: "categories" } })?.src).toContain("/categories/cat.png");
    expect(souqCategoryPhoto({ image: { key: "a/b.jpg", bucket: "products" } })?.src).toContain("/products/a/b.jpg");
    expect(souqCategoryPhoto({ image: null })).toBeNull();
    expect(souqCategoryPhoto({ image: { key: "https://artisanalscent", bucket: "products" } })).toBeNull();
  });
});

describe("souqCardPhotos", () => {
  it("keeps cards with a usable, distinct photo, up to the limit, with their discount", () => {
    const photos = souqCardPhotos(
      [
        card("1", { imageKey: null }),
        card("2", { discountPercent: 25 }),
        card("3", { imageKey: "https://artisanalscent" }),
        card("4", { imageKey: "seller/2.jpg" }),
        card("5", { discountPercent: 0 }),
        card("6"),
      ],
      "en",
      2,
    );
    expect(photos.map((p) => p.key)).toEqual(["2", "5"]);
    expect(photos[0]).toMatchObject({ href: "/en/p/ward/slug-2", label: "Product 2", discount: 25 });
    expect(photos[1]?.discount).toBeNull();
  });
});

describe("souqQuadTiles", () => {
  it("takes the biggest sub-categories first, then their children, linking each", () => {
    const dept = node("dept", {
      directCount: 0,
      children: [
        node("a", { children: [node("a1"), node("a2")] }),
        node("b", { image: null }),
        node("c"),
      ],
    });
    const tiles = souqQuadTiles(dept, [], "ar");
    expect(tiles.map((t) => t.key)).toEqual(["a", "c", "a1", "a2"]);
    expect(tiles[0]).toMatchObject({ href: "/c/a", label: "ar-a", discount: null });
  });

  it("fills from the department's products and never repeats a photo or a link", () => {
    const dept = node("dept", {
      directCount: 0,
      children: [node("a"), node("b", { image: { key: "seller/a.jpg", bucket: "products" } })],
    });
    const tiles = souqQuadTiles(dept, [card("p1"), card("p2", { imageKey: "seller/a.jpg" }), card("p3"), card("p4")], "en");
    expect(tiles.map((t) => t.key)).toEqual(["a", "p1", "p3", "p4"]);
    expect(tiles[1]?.href).toBe("/en/p/ward/slug-p1");
  });

  it("skips a child whose link is the department's own (an empty wrapper)", () => {
    const only = node("only");
    const dept = node("dept", { directCount: 0, children: [node("wrap", { directCount: 0, children: [only] })] });
    // dept → wrap → only all link to /c/only.
    const tiles = souqQuadTiles(dept, [card("p1"), card("p2"), card("p3"), card("p4")], "ar");
    expect(tiles.every((t) => t.href !== "/c/only")).toBe(true);
  });

  it("shows no quad with fewer than four photos", () => {
    expect(souqQuadTiles(node("dept", { children: [node("a")] }), [card("p1")], "ar")).toEqual([]);
  });
});
