import { describe, expect, it } from "vitest";
import { attachFileBody } from "@/app/[locale]/(builder)/ai-builder/_components/workspace.lib";
import { builderChatBodySchema } from "@/app/[locale]/(main)/ai-builder/builder.dto";
import { readFileColumns, toFileRows } from "@/app/[locale]/(main)/ai-builder/builder-intake.lib";
import { applyMapping, buildSheetModel } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib";
import { linkProductsSheet, parseDeliveryPrice, readEach, type LinkProduct } from "./ai-store-form.lib";

describe("parseDeliveryPrice", () => {
  it.each([
    ["", null],
    ["  ", null],
    ["60", 60],
    ["٦٠", 60],
    ["49.99", 49.99],
    ["0", 0],
    ["10000", 10_000],
    ["10001", undefined],
    ["-5", undefined],
    ["60 جنيه", undefined],
    ["1.234", undefined],
  ])("%s", (typed, price) => expect(parseDeliveryPrice(typed)).toBe(price));
});

const product = (over: Partial<LinkProduct["parsed"]> = {}, currency: string | null = "EGP"): LinkProduct => ({
  currency,
  parsed: {
    localized: { en: { title: "Vanilla candle", description: "A soy wax candle" }, ar: { title: "شمعة فانيليا", description: "شمعة من شمع الصويا" } },
    price: { list: 150.5 },
    images: ["https://shop.test/1.jpg", "http://shop.test/2.jpg", "https://shop.test/3.jpg"],
    ...over,
  },
});

/** What the server makes of the rows, as `attachFile` does. */
const asRows = (products: LinkProduct[]) => {
  const body = builderChatBodySchema.parse({ ...attachFileBody(linkProductsSheet(products, "EGP")), source: "links" });
  if (body.action !== "attachFile") throw new Error("wrong action");
  const sheet = buildSheetModel([body.headers, ...body.rows.map((row) => row.cells)]);
  const columns = readFileColumns(sheet);
  return { needsModel: columns.needsModel, rows: toFileRows(applyMapping(sheet, columns.mapping), columns.source).rows };
};

describe("products read from links", () => {
  it("become builder rows with no model call, and no stock is made up", () => {
    const { needsModel, rows } = asRows([product()]);
    expect(needsModel).toBe(false);
    expect(rows).toMatchObject([
      { name: "شمعة فانيليا", nameEn: "Vanilla candle", price: 15_050, stock: null, unlimited: false, images: ["https://shop.test/1.jpg", "https://shop.test/3.jpg"] },
    ]);
  });

  it("a price in another currency waits for the seller", () => {
    expect(asRows([product({}, "USD")]).rows[0]).toMatchObject({ name: "شمعة فانيليا", price: null });
    // Written another way ("ج.م"), or not written: kept, like the link importer.
    expect(asRows([product({}, "ج.م")]).rows[0]).toMatchObject({ price: 15_050 });
    expect(asRows([product({}, null)]).rows[0]).toMatchObject({ price: 15_050 });
  });

  it("a page with one language and no price or photo still gives a row to finish", () => {
    const { rows } = asRows([product({ localized: { en: { title: "Mug" }, ar: { title: "Mug" } }, price: undefined, images: undefined }), product()]);
    expect(rows[0]).toMatchObject({ name: "Mug", price: null, images: [] });
  });

  it("one product alone with only a name is still read", () => {
    const { rows } = asRows([product({ localized: { en: { title: "Mug" } }, price: undefined, images: undefined })]);
    expect(rows).toMatchObject([{ name: "Mug", price: null }]);
  });

  it("never cuts a photo link", () => {
    const long = `https://shop.test/${"a".repeat(1880)}.jpg`;
    expect(linkProductsSheet([product({ images: ["https://shop.test/1.jpg", long] })], "EGP").rows[0]!.cells[5]).toBe("https://shop.test/1.jpg");
  });
});

describe("readEach", () => {
  it("reads every link, a few at a time, and keeps the ones that failed as null", async () => {
    let running = 0;
    let most = 0;
    const out = await readEach(["a", "b", "c", "d", "e"], async (url) => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running--;
      if (url === "c") throw new Error("fetchFailed");
      return url.toUpperCase();
    });
    expect(most).toBeLessThanOrEqual(3);
    expect([...out].sort()).toEqual([["a", "A"], ["b", "B"], ["c", null], ["d", "D"], ["e", "E"]]);
  });
});
