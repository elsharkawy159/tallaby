import { describe, expect, it } from "vitest";
import { productsToSheetRows, type ExportProduct } from "./product-excel";
import { splitImageCell } from "./product-import-headers";
import { buildOptionVariants, sheetHeaders, type VariantAmounts } from "./product-sheet.lib";

const product: ExportProduct = {
  title: { ar: "مروحة", en: "Portable Fan" },
  description: { ar: "", en: "A fan." },
  seo: { title: "", description: "" },
  sku: "PROD_1",
  category: "Fans",
  brand: "Jsdoin",
  images: ["a.jpg", "b.jpg"],
  status: "active",
  condition: "new",
  quantity: 7,
  trackStock: true,
  price: 300,
  salePrice: 150,
  weightGrams: 250,
  variants: [],
};
const exported = (change: Partial<ExportProduct> = {}) => productsToSheetRows([{ ...product, ...change }], "en")[0]!;

describe("productsToSheetRows", () => {
  it("writes a product under the template's columns", () => {
    expect(Object.keys(exported())).toEqual(sheetHeaders("en"));
    expect(exported()).toMatchObject({ "Name (Arabic)": "مروحة", "Name (English)": "Portable Fan", Price: 300, "Sale price": 150, "Stock per variant": 7, "Option 1": "", Status: "Active", Condition: "New", "Weight (grams)": 250 });
  });
  const saved = (amounts: VariantAmounts[] = []) =>
    buildOptionVariants([{ name: "Size", values: ["S", "M"] }], { sku: "X", price: 150, listPrice: 300, stock: 4 }, amounts).map((v) => ({ option1: v.option1 ?? null, option2: null, option3: null, position: v.position, stock: v.stock, localized: v.localized, price: v.listPrice, salePrice: v.price }));
  it("writes the options in one row, and one amount when the variants share it", () => {
    expect(exported({ quantity: 8, variants: saved() })).toMatchObject({ "Option 1": "Size", "Values 1": "S, M", Price: 300, "Sale price": 150, "Stock per variant": 4 });
  });
  it("writes an amount for each variant when they differ", () => {
    const variants = saved([{ price: 250, listPrice: 300, stock: 4 }, { price: 400, listPrice: 400, stock: 0 }]);
    expect(exported({ variants })).toMatchObject({ Price: "300, 400", "Sale price": "250, 400", "Stock per variant": "4, 0" });
  });
  it("keeps the order, and a variant the product doesn't have gets no stock", () => {
    const options = [{ name: "Size", values: ["S", "M"] }, { name: "Color", values: ["Red", "Blue"] }];
    const variants = buildOptionVariants(options, { sku: "X", price: 10, listPrice: 10, stock: 5 }).filter((v) => v.title !== "M / Red").map((v) => ({ option1: v.option1 ?? null, option2: v.option2 ?? null, option3: null, position: v.position, stock: v.stock, localized: v.localized, price: v.listPrice, salePrice: v.price }));
    expect(exported({ price: 10, salePrice: 10, variants: variants.reverse() })).toMatchObject({ "Values 2": "Red, Blue", Price: 10, "Sale price": "", "Stock per variant": "5, 5, 0, 5" });
  });
  it("leaves out a sale that isn't one, and the count of unlimited stock", () => {
    expect(exported({ salePrice: 300, trackStock: false })).toMatchObject({ "Sale price": "", "Stock per variant": "" });
  });
  it("a hidden product stays a draft", () => expect(exported({ status: "pending" }).Status).toBe("Draft"));
});

describe("splitImageCell", () => {
  const link = "https://example.com/images/fan-main.jpg";
  const link2 = "https://cdn.example.com/w_300,h_200/fan.v2.png?x=1.5";

  it("keeps one link whole", () => {
    expect(splitImageCell(link)).toEqual([link]);
  });

  it("reads back what the export writes", () => {
    const images = ["ebd49d39/2026-12-04/1796-photo.jpeg", link, link2];
    expect(splitImageCell(exported({ images })["Photo links"])).toEqual(images);
  });

  it.each([
    ["a semicolon", `${link}; ${link2}`],
    ["a comma", `${link},${link2}`],
    ["an Arabic comma", `${link}، ${link2}`],
    ["an Arabic semicolon", `${link}؛${link2}`],
    ["a new line", `${link}\r\n${link2}`],
    ["a space", `${link} ${link2}`],
  ])("splits links on %s", (_, cell) => {
    expect(splitImageCell(cell)).toEqual([link, link2]);
  });

  it("gives an empty list for an empty cell", () => {
    expect(splitImageCell("")).toEqual([]);
    expect(splitImageCell(" ; ")).toEqual([]);
    expect(splitImageCell(undefined)).toEqual([]);
  });
});
