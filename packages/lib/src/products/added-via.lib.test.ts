import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRODUCT_ADDED_VIA, parseProductAddedVia } from "./added-via.lib";

describe("how a product was added", () => {
  it("keeps known methods and refuses anything else", () => {
    for (const method of PRODUCT_ADDED_VIA) expect(parseProductAddedVia(method)).toBe(method);
    for (const bad of ["", "AI", "toString", 1, null, undefined, {}, ["ai"]]) expect(parseProductAddedVia(bad)).toBeNull();
  });

  it("matches the database check", () => {
    const sql = readFileSync(new URL("../../../db/migrations/0199_products_added_via.sql", import.meta.url), "utf8");
    const allowed = /added_via IN \(([^)]*)\)/.exec(sql)![1]!.split(",").map((value) => value.trim().replace(/'/g, ""));
    // 0239 adds the last one.
    expect([...allowed, "supplier"]).toEqual([...PRODUCT_ADDED_VIA]);
  });
});
