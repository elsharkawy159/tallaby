import { describe, expect, it } from "vitest";
import { keepForView, parsePendingCartsParams } from "./pending-carts.params";

describe("keepForView", () => {
  it("keeps the search, filters, sort and page size, and starts at page 1", () => {
    expect(
      keepForView({ view: "abandoned", page: "4", search: "منى", source: ["store", "marketplace"], sort: "createdAt.asc", pageSize: "50" }),
    ).toEqual({ search: "منى", source: "store,marketplace", sort: "createdAt.asc", pageSize: "50" });
  });
});

describe("parsePendingCartsParams", () => {
  it("reads the view and falls back to all", () => {
    expect(parsePendingCartsParams({ view: "with-items", reminder: "reminded" })).toMatchObject({ view: "with-items", reminder: ["reminded"] });
    expect(parsePendingCartsParams({ view: "nope" }).view).toBe("all");
  });
});
