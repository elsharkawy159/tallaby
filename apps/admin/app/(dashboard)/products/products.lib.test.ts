import { describe, expect, it } from "vitest";
import { getProductsFilters } from "./_components/table-columns";
import {
  approveAllQuestion,
  buildInventoryRows,
  computeInventorySummary,
  productNotFound,
  stockLevel,
  storefrontProductUrl,
} from "./products.lib";
import { PRODUCTS_FILTER_KEYS, parseProductsParams } from "./products.params";
import type { ProductVariantRow } from "./products.types";

const variant = (title: string, stock: number): ProductVariantRow => ({
  id: title, title, stock, sku: null, price: 100, imageUrl: null, option1: "Red", option2: null, option3: "XL", position: 1,
});
const product = { id: "p", sku: "SKU", quantity: "7", trackStock: true };

describe("stock", () => {
  it("is never low or out while it isn't counted", () => {
    expect([0, 9, 10].map((stock) => stockLevel(stock, true))).toEqual(["out_of_stock", "low_stock", "in_stock"]);
    expect([0, 9, 10].map((stock) => stockLevel(stock, false))).toEqual(["not_tracked", "not_tracked", "not_tracked"]);
  });

  it("adds up the variants when there are any, else the product's own number", () => {
    const rows = buildInventoryRows(product, [variant("a", 0), variant("b", 4), variant("c", 20)]);
    expect(computeInventorySummary(true, 3, rows)).toEqual({ trackStock: true, totalVariants: 3, totalQuantity: 24, lowStock: 1, outOfStock: 1 });
    expect(rows[0]!.options).toEqual(["Red", "XL"]);
    expect(buildInventoryRows(product, [])).toMatchObject([{ quantity: 7, status: "low_stock", price: null }]);
  });

  it("counts nothing as low or out for a product that doesn't track it", () => {
    const rows = buildInventoryRows({ ...product, trackStock: false }, [variant("a", 0)]);
    expect(computeInventorySummary(false, 1, rows)).toMatchObject({ trackStock: false, lowStock: 0, outOfStock: 0 });
  });
});

describe("products filters", () => {
  const filters = getProductsFilters({ categories: [], brands: [], sellers: [{ value: "nour", label: "Nour" }] }, true);

  it("has a control for every filter the URL can hold", () => {
    expect(filters.map(({ id }) => id).filter((id) => id !== "created").sort()).toEqual([...PRODUCTS_FILTER_KEYS].sort());
  });

  it("searches the sellers on the server and names the one in the URL", () => {
    expect(filters.find(({ id }) => id === "seller")).toMatchObject({ type: "search", options: [{ value: "nour", label: "Nour" }] });
    expect(parseProductsParams({ seller: "nour" }).seller).toEqual(["nour"]);
  });

  it("puts waiting products first only in the default order", () => {
    expect(parseProductsParams({}).pendingFirst).toBe(true);
    expect(parseProductsParams({ sort: "quantity.asc" })).toMatchObject({ pendingFirst: false, sort: { id: "quantity", desc: false } });
  });
});

it("says how many products Approve all publishes", () => {
  expect(approveAllQuestion(1).title).toBe("Publish 1 product?");
  expect(approveAllQuestion(1234).title).toBe("Publish 1,234 products?");
});

it("links to the product on its own store only", () => {
  expect(storefrontProductUrl("https://nour.example", "كوب")).toBe(`https://nour.example/products/${encodeURIComponent("كوب")}`);
  expect(storefrontProductUrl(undefined, "mug")).toBeNull();
  expect(storefrontProductUrl("https://nour.example", "")).toBeNull();
});

it("tells a missing product from a failed read", () => {
  expect(productNotFound({ success: false, error: "Product not found" })).toBe(true);
  expect(productNotFound({ success: false, error: "connection refused" })).toBe(false);
});
