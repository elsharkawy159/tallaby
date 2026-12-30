import { describe, expect, it } from "vitest";
import { groupSupplierProducts, stockTarget, supplierCost, supplierMarginSchema, supplierSalePrice } from "./supplier-products.lib";
import { fakeProduct } from "./testing/fake-supplier";

const colour = (value: string) => [{ name: "Colour", value }];
const ids = (products: Parameters<typeof groupSupplierProducts>[0]) => groupSupplierProducts(products).map((group) => group.map((p) => p.id));

describe("groupSupplierProducts", () => {
  it("joins the options of one product", () => {
    expect(ids([fakeProduct("1", { name: "Lamp", options: colour("Red") }), fakeProduct("2", { name: " Lamp ", options: colour("Blue") })])).toEqual([["1", "2"]]);
  });

  it("keeps different products with one name apart", () => {
    expect(ids([fakeProduct("1", { name: "Lamp" }), fakeProduct("2", { name: "Lamp" })])).toEqual([["1"], ["2"]]);
    expect(ids([fakeProduct("1", { name: "Lamp", options: colour("Red") }), fakeProduct("2", { name: "Lamp", options: colour("Red") })])).toEqual([["1"], ["2"]]);
    expect(
      ids([fakeProduct("1", { name: "Lamp", options: colour("Red") }), fakeProduct("2", { name: "Lamp", options: [{ name: "Size", value: "L" }] })]),
    ).toEqual([["1"], ["2"]]);
  });

  it("joins up to three option names, as a product holds", () => {
    const options = (last: string) => ["A", "B", "C", "D"].map((name) => ({ name, value: name === "D" ? last : "x" }));
    expect(ids([fakeProduct("1", { name: "Lamp", options: options("1") }), fakeProduct("2", { name: "Lamp", options: options("2") })])).toEqual([["1"], ["2"]]);
  });
});

describe("prices", () => {
  it.each([
    [45000, { kind: "none" }, 45000],
    [45000, { kind: "amount", piastres: 5000 }, 50000],
    [45000, { kind: "percent", percent: 10 }, 49500],
    [45050, { kind: "none" }, 45100],
    [45000, { kind: "percent", percent: 0.1 }, 45100],
  ] as const)("sells %i with %o for %i", (min, margin, price) => {
    expect(supplierSalePrice(min, margin)).toBe(price);
  });

  it("refuses a loss and a margin that can't be meant", () => {
    for (const margin of [{ kind: "amount", piastres: -1 }, { kind: "percent", percent: -5 }, { kind: "percent", percent: 1001 }, { kind: "amount", piastres: 1.5 }]) {
      expect(supplierMarginSchema.safeParse(margin).success).toBe(false);
    }
    expect(supplierMarginSchema.safeParse({ kind: "percent", percent: 1000 }).success).toBe(true);
  });

  it("costs the supplier's price less the profit inside it", () => {
    expect(supplierCost({ minPricePiastres: 45000, builtInProfitPiastres: 9000 })).toBe(36000);
    expect(supplierCost({ minPricePiastres: 45000, builtInProfitPiastres: 50000 })).toBe(0);
  });
});

describe("stockTarget", () => {
  it.each([
    [true, 49, 100],
    [true, 50, null],
    [true, 0, 100],
    [false, 3, 0],
    [false, 0, null],
  ] as const)("available %s with %i left → %s", (available, current, target) => {
    expect(stockTarget(available, current)).toBe(target);
  });
});
