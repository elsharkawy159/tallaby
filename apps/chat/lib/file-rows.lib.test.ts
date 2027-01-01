import { expect, it } from "vitest";
import { buildSheetModel } from "@workspace/lib/products/file-rows";
import { toFileRows } from "./file-rows.lib";

it("reads Arabic and English columns, with the product's link", () => {
  const arabic = toFileRows(buildSheetModel([["الاسم", "السعر", "سعر العرض", "الكمية", "رابط المنتج"], ["حقيبة", "1,200", "950", "3", "https://shop.com/bag"]]));
  expect(arabic).toMatchObject([{ row: 2, name: "حقيبة", price: "1,200", salePrice: "950", stock: "3", link: "https://shop.com/bag" }]);
  expect(toFileRows(buildSheetModel([["Name", "Regular price", "Images"], ["Bag", "300", "https://cdn.com/a.jpg"]]))).toMatchObject([{ name: "Bag", price: "300", images: "https://cdn.com/a.jpg" }]);
});

it("says so when there is no name or price column", () => {
  expect(toFileRows(buildSheetModel([["الكود", "الملاحظات"], ["1", "x"]]))).toBeNull();
  expect(toFileRows(buildSheetModel([["حقيبة", "300"], ["حزام", "200"]]))).toBeNull();
});
