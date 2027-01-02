import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { applyMapping, buildSheetModel, summarizeRows, templateMapping } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib";
import { sheetHeaders } from "@/lib/product-sheet.lib";
import { buildProductTemplate, templateExample } from "./product-template.server";

describe.each(["ar", "en"] as const)("the %s template", (locale) => {
  const read = async (categories: string[] = []) => {
    const file = await buildProductTemplate(locale, categories);
    return { file, workbook: XLSX.read(file, { type: "array" }) };
  };

  it("has the products sheet first: the headers, then one complete test product", async () => {
    const { workbook } = await read();
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[workbook.SheetNames[0]!]!, { header: 1 });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(sheetHeaders(locale));
    const example = templateExample(locale);
    const empty = Object.entries(example).filter(([, value]) => value === "").map(([key]) => key);
    expect(empty).toEqual(["option3", "values3"]);
  });

  it("is read by the file importer as one product with six variants", async () => {
    const { workbook } = await read();
    const model = buildSheetModel(XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[workbook.SheetNames[0]!]!, { header: 1, defval: "" }));
    const mapping = templateMapping(model.headers);
    expect(mapping).not.toBeNull();
    const { ready, problems } = summarizeRows(applyMapping(model, mapping!));
    expect(problems).toEqual([]);
    expect(ready).toHaveLength(1);
    expect(ready[0]).toMatchObject({ listPiastres: 35_000, salePiastres: 29_900, stock: 10, weightGrams: 200, condition: "new", draft: false });
    expect(ready[0]!.options.map((option) => option.values.length)).toEqual([3, 2]);
    expect(ready[0]!.perVariant.map(({ listPiastres, salePiastres, stock }) => [listPiastres / 100, salePiastres! / 100, stock])).toEqual([[350, 299, 10], [350, 299, 10], [350, 299, 10], [350, 299, 10], [400, 350, 5], [400, 350, 5]]);
  });

  it("offers the store's own categories", async () => {
    const { file } = await read(["A", "B › C"]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer);
    expect(workbook.getWorksheet("Lists")!.getCell("C2").value).toBe("B › C");
    expect(workbook.getWorksheet("Lists")!.state).toBe("veryHidden");
  });
});
