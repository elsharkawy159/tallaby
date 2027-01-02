import { describe, expect, it } from "vitest";
import { parsePriceToPiastres } from "@workspace/lib/products/file-rows";
import { normalizeHeaderKey, PRODUCT_IMPORT_HEADER_MAP } from "./product-import-headers";
import {
  buildOptionVariants,
  isActiveCell,
  isDraftCell,
  matchStoreCategory,
  optionsOfVariants,
  PRODUCT_SHEET_KEYS,
  productSheetColumns,
  readAmounts,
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
    const many = Array.from({ length: 11 }, (_, i) => `v${i}`).join(",");
    expect(options(["A", many], ["B", many])).toEqual({ ok: false, problem: "tooManyVariants" });
    expect(options(["A", "x".repeat(260)])).toEqual({ ok: false, problem: "optionTooLong" });
  });
});

describe("an option written in more than one column", () => {
  it("is one option with all the values (a seller's file, 2027-01-02)", () => {
    expect(ok(["المقاس", "مقاس 1: من 60 لـ 80 كيلو, مقاس 2: من 85 لـ 120 كيلو"], ["المقاس", "مقاس 3: من 125"], ["المقاس ", "مقاس 4: من 150"])).toEqual([
      { name: "المقاس", values: ["مقاس 1: من 60 لـ 80 كيلو", "مقاس 2: من 85 لـ 120 كيلو", "مقاس 3: من 125", "مقاس 4: من 150"] },
    ]);
    expect(ok(["Size", "S, M"], ["Color", "Red"], ["size", "m, L"])).toEqual([{ name: "Size", values: ["S", "M", "L"] }, { name: "Color", values: ["Red"] }]);
  });
});

describe("readAmounts", () => {
  const sizes = ok(["Size", "S, M, L"]);
  const both = ok(["Size", "S, M, L"], ["Color", "Black, White"]);
  const read = (cell: string, picked = sizes) => {
    const result = readAmounts(cell, picked, parsePriceToPiastres);
    return result.ok ? result.amounts.map((amount) => amount / 100) : result.problem;
  };
  it("one amount is for every variant", () => {
    expect(read("350")).toEqual([350, 350, 350]);
    expect(read("1,200 جنيه")).toEqual([1200, 1200, 1200]);
    expect(read("350", [])).toEqual([350]);
  });
  it.each(["350, 400, 450", "350،400،450", "350;400;450", "350 / 400 / 450", "350\n400\n450", "350,400,450", "350 | 400 | 450 |", "٣٥٠، ٤٠٠، ٤٥٠"])("%j is one for each value", (cell) => {
    expect(read(cell)).toEqual([350, 400, 450]);
  });
  it("follows the option with that many values, or every variant", () => {
    expect(read("1, 2, 3", both)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(read("1, 2", both)).toEqual([1, 2, 1, 2, 1, 2]);
    expect(read("1, 2, 3, 4, 5, 6", both)).toEqual([1, 2, 3, 4, 5, 6]);
    // Two options with as many values each: the first one.
    expect(read("1, 2", ok(["Size", "S, M"], ["Color", "Black, White"]))).toEqual([1, 1, 2, 2]);
  });
  it("keeps the thousands of each", () => expect(read("1,200; 1,300; 12,500.50")).toEqual([1200, 1300, 12500.5]));
  it("refuses what it can't be sure of", () => {
    expect(read("350,400", ok(["Size", "S, M"]))).toBe("amountUnclear");
    expect(read("350, 400")).toBe("amountCount");
    expect(read("350, , 400")).toBe("amountUnclear");
    expect(read("350, x, 400")).toBe("amountUnclear");
    expect(read("free")).toBe("bad");
    expect(read("350, 400, 450", [])).toBe("bad");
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
  it("gives each variant its own amounts", () => {
    const own = [1, 2].map((n) => ({ price: n, listPrice: n * 10, stock: n * 100 }));
    expect(buildOptionVariants(ok(["Size", "S, M"]), row, own).map(({ price, listPrice, stock }) => ({ price, listPrice, stock }))).toEqual(own);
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
  it("only a clear yes is Active", () => {
    expect(["Active", " نشط", "TRUE", true].every(isActiveCell)).toBe(true);
    expect(["", "Draft", "غير نشط", "inactive", undefined].some(isActiveCell)).toBe(false);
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
