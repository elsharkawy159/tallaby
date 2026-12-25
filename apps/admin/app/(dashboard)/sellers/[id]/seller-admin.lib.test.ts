import { describe, expect, it } from "vitest";
import { changeSummary } from "./seller-admin.lib";

describe("changeSummary", () => {
  it("shows only the changed fields", () => {
    const line = "status: pending → active";
    expect(changeSummary({ id: "1", status: "pending" }, { id: "1", status: "active" })).toEqual({ short: line, full: line });
  });

  it("shows a created or deleted record's fields against none", () => {
    expect(changeSummary({}, { name: "Shoes" }).full).toBe("name: none → Shoes");
    expect(changeSummary({ orderNumber: "A1" }, {}).full).toBe("orderNumber: A1 → none");
  });

  it("shortens long values and many fields, and keeps the full text", () => {
    const long = "x".repeat(100);
    const { short, full } = changeSummary({}, { a: long, b: 1, c: { d: 2 }, e: true });
    expect(short.split("\n")).toEqual([`a: none → ${"x".repeat(31)}…`, "b: none → 1", 'c: none → {"d":2}', "+1 more"]);
    expect(full).toContain(long);
    expect(full).toContain("e: none → true");
  });

  it("has a dash for no change or a broken row", () => {
    expect(changeSummary({ a: 1 }, { a: 1 }).full).toBe("—");
    expect(changeSummary(null, "x").full).toBe("—");
  });
});
