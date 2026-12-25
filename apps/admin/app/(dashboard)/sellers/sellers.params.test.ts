import { describe, expect, it } from "vitest";
import { paramsWithout } from "../_components/data-table/search-params";
import { activeStatusTab, parseSellersParams } from "./sellers.params";

describe("sellers URL params", () => {
  it("keep their names and values", () => {
    expect(
      parseSellersParams({
        search: " نور ",
        status: "approved,pending",
        verification: "verified",
        source: "tiktok,unknown",
        site: "published",
        wallet: "negative",
        trial: "offline",
        joinedFrom: "2026-12-01",
        joinedTo: "2026-12-02",
        sort: "walletBalance.asc",
        page: "2",
      }),
    ).toMatchObject({
      search: "نور",
      status: ["approved", "pending"],
      verification: ["verified"],
      source: ["tiktok", "unknown"],
      site: ["published"],
      wallet: ["negative"],
      trial: ["offline"],
      joinedFrom: "2026-12-01T00:00:00.000Z",
      joinedTo: "2026-12-03T00:00:00.000Z",
      sort: { id: "walletBalance", desc: false },
      limit: 20,
      offset: 20,
    });
  });

  it("highlight a tab only for its own status", () => {
    expect(activeStatusTab({})).toBe("all");
    expect(activeStatusTab({ status: "pending" })).toBe("pending");
    expect(activeStatusTab({ status: "pending,approved" })).toBe("");
    expect(activeStatusTab({ status: "restricted" })).toBe("");
  });

  it("stay on when a tab is opened, except its own param and the page", () => {
    expect(paramsWithout({ status: "pending", page: "3", search: "a, b", trial: "offline" }, "status")).toEqual({
      search: "a, b",
      trial: "offline",
    });
  });
});
