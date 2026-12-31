import { describe, expect, it } from "vitest";
import { normalizeHeaderKey, PRODUCT_IMPORT_HEADER_MAP } from "./product-import-headers";
import {
  buildOptionVariants,
  isDraftCell,
  matchStoreCategory,
  optionsOfVariants,
  PRODUCT_SHEET_KEYS,
  productSheetColumns,
  readCondition,
  readSheetOptions,
  sheetHeaders,
  splitOptionValues,
  variantCount,
} from "./product-sheet.lib";

const options = (...pairs: [string, string][]) => readSheetOptions(pairs.map(([name, values]) => ({ name, values })));
const ok = (...pairs: [string, string][]) => {
  const result = options(...pairs);
  if (!result.ok) throw new Error(result.problem);
  return result.options;
};
const row = { sku: "TSHIRT-01", price: 299, listPrice: 350, stock: 10 };

describe("headers", () => {
  it.each(["ar", "en"] as const)("the import and the file importer read every %s header", (locale) => {
    const headers = sheetHeaders(locale);
    expect(new Set(headers).size).toBe(headers.length);
    expect(headers.filter((header) => !(normalizeHeaderKey(header) in PRODUCT_IMPORT_HEADER_MAP))).toEqual([]);
    expect(Object.keys(productSheetColumns(headers) ?? {})).toHaveLength(PRODUCT_SHEET_KEYS.length);
  });
  it("another file is not our sheet", () => {
    expect(productSheetColumns(["Name", "Price", "Stock", "Size"])).toBeNull();
  });
});

describe("splitOptionValues", () => {
  it.each([
    ["Small, Medium, Large", ["Small", "Medium", "Large"]],
    ["أسود، أبيض ،أحمر", ["أسود", "أبيض", "أحمر"]],
    [" S ,, s, M\nL ", ["S", "M", "L"]],
    [42, ["42"]],
    ["", []],
  ])("reads %j", (cell, expected) => expect(splitOptionValues(cell)).toEqual(expected));
});

describe("readSheetOptions", () => {
  it("skips empty pairs, wherever they are", () => {
    expect(ok(["", ""], ["Size", "S, M"])).toEqual([{ name: "Size", values: ["S", "M"] }]);
    expect(ok()).toEqual([]);
  });
  it("says what is wrong", () => {
    expect(options(["", "S, M"])).toEqual({ ok: false, problem: "optionNoName" });
    expect(options(["Size", " , "])).toEqual({ ok: false, problem: "optionNoValues" });
    expect(options(["Size", "S"], ["size", "M"])).toEqual({ ok: false, problem: "optionRepeated" });
    const many = Array.from({ length: 11 }, (_, i) => `v${i}`).join(",");
    expect(options(["A", many], ["B", many])).toEqual({ ok: false, problem: "tooManyVariants" });
    expect(options(["A", "x".repeat(260)])).toEqual({ ok: false, problem: "optionTooLong" });
  });
});

describe("buildOptionVariants", () => {
  it("makes every combination, each with the row's price and stock", () => {
    const picked = ok(["المقاس", "S, M, L"], ["Color", "Black, White"]);
    const variants = buildOptionVariants(picked, row);
    expect(variantCount(picked)).toBe(6);
    expect(variants).toHaveLength(6);
    expect(variants.map((v) => v.title)).toEqual(["S / Black", "S / White", "M / Black", "M / White", "L / Black", "L / White"]);
    expect(variants.map((v) => v.sku)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `TSHIRT-01-${n}`));
    expect(variants.every((v) => v.stock === 10 && v.price === 299 && v.listPrice === 350)).toBe(true);
    expect(variants.filter((v) => v.isDefault)).toHaveLength(1);
    expect(variants[0]).toMatchObject({
      option1: "Size: S",
      option2: "Color: Black",
      localized: { ar: { option1: "المقاس: S", option2: "اللون: Black" }, optionMeta: [{ kind: "size" }, { kind: "color" }] },
    });
  });
  it("keeps an option it doesn't know as written", () => {
    expect(buildOptionVariants(ok(["الرائحة", "ورد"]), row)[0]).toMatchObject({ option1: "الرائحة: ورد", localized: { optionMeta: [{ kind: "custom" }] } });
  });
  it("no options, no variants", () => expect(buildOptionVariants([], row)).toEqual([]));
  it("reads back from the saved variants as it was written", () => {
    const picked = ok(["Size", "S, M"], ["Color", "Black, White"], ["Material", "Cotton"]);
    expect(optionsOfVariants(buildOptionVariants(picked, row).reverse(), "en")).toEqual(picked);
  });
});

describe("cells with fixed values", () => {
  it("only a clear no is a draft", () => {
    expect(["Draft", "مسودة", "false", false].every(isDraftCell)).toBe(true);
    expect(["", "Active", "نشط", "true", undefined].some(isDraftCell)).toBe(false);
  });
  it("reads a condition in both languages", () => {
    expect([readCondition(""), readCondition("جديد"), readCondition("Used, good"), readCondition("used_good"), readCondition("??")]).toEqual(["new", "new", "used_good", "used_good", null]);
  });
});

describe("matchStoreCategory", () => {
  const men = { name: "Men", nameAr: "رجالي" };
  const women = { name: "Women", nameAr: "حريمي" };
  const list = [
    { id: 1, ...men, path: [] },
    { id: 2, name: "Shirts", nameAr: "قمصان", path: [men] },
    { id: 3, name: "Shirts", nameAr: "قمصان", path: [women] },
  ];
  it("finds the category by its path in either language, else by name", () => {
    expect(matchStoreCategory(list, "Women › Shirts")?.id).toBe(3);
    expect(matchStoreCategory(list, "حريمي > قمصان")?.id).toBe(3);
    expect(matchStoreCategory(list, "shirts")?.id).toBe(2);
    expect(matchStoreCategory(list, "Kids › Shirts")).toBeNull();
    expect(matchStoreCategory(list, "")).toBeNull();
  });
});
