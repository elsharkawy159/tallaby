import { describe, expect, it } from "vitest";
import {
  LABEL_MAX_ITEMS,
  LABEL_MAX_TOTAL,
  LABEL_PARTS,
  LABEL_SIZE_IDS,
  barcodeWidth,
  labelPages,
  labelSize,
  parseLabelLines,
  parseLabelParts,
  parseLabelSize,
  printLabelsHref,
} from "./labels.lib";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("label links", () => {
  it("reads back what it wrote", () => {
    const lines = [{ kind: "product" as const, id: uuid(1), quantity: 3 }, { kind: "variant" as const, id: uuid(2), quantity: 1 }];
    const url = new URL(printLabelsHref({ storeId: uuid(9), lines, size: "roll_50x30", parts: ["price"], autoPrint: true }), "https://x.test");
    expect(parseLabelLines(url.searchParams.get("items"))).toEqual(lines);
    expect(parseLabelSize(url.searchParams.get("size"))).toBe("roll_50x30");
    expect(parseLabelParts(url.searchParams.get("show"))).toEqual(["price"]);
    expect(url.searchParams.get("print")).toBe("1");
  });

  it("drops bad and repeated items", () => {
    expect(parseLabelLines(`x${uuid(1)}:1,p123:1,p${uuid(1)}:0,p${uuid(1)}:-2,p${uuid(1)}:2,p${uuid(1)}:5`)).toEqual([
      { kind: "product", id: uuid(1), quantity: 2 },
    ]);
    expect(parseLabelLines(["a"])).toEqual([]);
    expect(parseLabelLines(undefined)).toEqual([]);
  });

  it("keeps both limits", () => {
    const many = Array.from({ length: 60 }, (_, i) => `p${uuid(i)}:1`).join(",");
    expect(parseLabelLines(many)).toHaveLength(LABEL_MAX_ITEMS);
    const total = parseLabelLines(`p${uuid(1)}:400,p${uuid(2)}:400,p${uuid(3)}:1`).reduce((sum, line) => sum + line.quantity, 0);
    expect(total).toBe(LABEL_MAX_TOTAL);
  });

  it("falls back to a known size and every part", () => {
    expect(parseLabelSize("a3")).toBe("a4_65");
    expect(parseLabelParts("logo")).toEqual([...LABEL_PARTS]);
  });
});

describe("label sizes", () => {
  it("fit on an A4 page", () => {
    for (const id of LABEL_SIZE_IDS) {
      const { width, height, sheet } = labelSize(id);
      if (!sheet) continue;
      expect(sheet.marginX * 2 + width * sheet.columns + sheet.gapX * (sheet.columns - 1), id).toBeCloseTo(210, 5);
      expect(sheet.marginY * 2 + height * sheet.rows, id).toBeCloseTo(297, 5);
    }
  });

  it("fill a sheet, then start another", () => {
    const pages = labelPages([{ value: "a", quantity: 20 }, { value: "b", quantity: 5 }], "a4_21");
    expect(pages.map((page) => page.length)).toEqual([21, 4]);
    expect(pages[0]!.at(-1)).toBe("b");
    expect(labelPages([{ value: "a", quantity: 3 }], "roll_40x25")).toEqual([["a"], ["a"], ["a"]]);
  });
});

describe("barcodeWidth", () => {
  it("draws a code that fits inside the label", () => {
    const width = barcodeWidth("SKU-1042", "a4_65")!;
    expect(width).toBeGreaterThan(20);
    expect(width).toBeLessThanOrEqual(38.1 - 3);
  });

  it("refuses a code too long to scan, Arabic, and none", () => {
    expect(barcodeWidth("SKU-1042-BLACK-EXTRA-LARGE", "a4_65")).toBeNull();
    expect(barcodeWidth("SKU-1042-BLACK-EXTRA-LARGE", "roll_100x50")).not.toBeNull();
    expect(barcodeWidth("قميص", "roll_100x50")).toBeNull();
    expect(barcodeWidth(null, "roll_100x50")).toBeNull();
  });
});
