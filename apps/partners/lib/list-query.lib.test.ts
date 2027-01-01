import { describe, expect, it } from "vitest";
import { commissionsQuery, emptyMerchants, leadsQuery, listHref, merchantsQuery, overviewDays, pageOf, peopleQuery, teamMerchantsQuery } from "./list-query.lib";

describe("what the address asks for", () => {
  it("reads the merchants page", () => {
    expect(merchantsQuery({ stage: "quiet", search: "  50% ", page: "3" })).toEqual({ stage: "quiet", search: "50%", page: 3 });
    expect(merchantsQuery({})).toEqual({ stage: undefined, search: undefined, page: 1 });
    expect(merchantsQuery({ stage: "invited", page: "2" }), "a tab, though not a stage of a merchant").toEqual({ stage: "invited", search: undefined, page: 2 });
  });

  it("falls back to everything for what it doesn't know", () => {
    expect(merchantsQuery({ stage: "closed", search: "", page: "-2" })).toEqual({ stage: undefined, search: undefined, page: 1 });
    expect(merchantsQuery({ stage: ["active", "quiet"], page: "1e9" })).toEqual({ stage: "active", search: undefined, page: 1 });
    expect(merchantsQuery({ search: "x".repeat(500) }).search).toHaveLength(100);
    expect(commissionsQuery({ month: "2026-13", status: "paid" })).toEqual({ month: undefined, merchantId: undefined, status: undefined, page: 1 });
  });

  it("keeps an unreadable merchant as one that matches nothing, never as all merchants", () => {
    const id = "5f0e6f0a-4c86-4a1e-9b0e-0d8c5a2f4b11";
    expect(commissionsQuery({ merchantId: id, month: "2026-12", status: "reversed", page: "2" })).toEqual({ merchantId: id, month: "2026-12", status: "reversed", page: 2 });
    expect(commissionsQuery({ merchantId: "' OR 1=1" }).merchantId).toBe("unknown");
  });

  it("reads the leads page, and never a search: names and phones don't belong in an address", () => {
    expect(leadsQuery({})).toEqual({ view: "due", layout: undefined, status: undefined, industry: undefined, sort: undefined, whose: undefined, page: 1 });
    expect(leadsQuery({ view: "all", status: "interested", industry: "fashion", sort: "score", whose: "team", page: "2", layout: "board" })).toEqual({ view: "all", layout: "board", status: "interested", industry: "fashion", sort: "score", whose: "team", page: 2 });
    expect(leadsQuery({ view: "x", layout: "list", status: "constructor", industry: "guns", sort: "toString", whose: "ali", page: "x" })).toEqual(leadsQuery({}));
    expect(JSON.stringify(leadsQuery({ search: "Hoda", q: "Hoda", ownerId: "Hoda", city: "Hoda" }))).not.toContain("Hoda");
  });

  it("whose leads or merchants: one's own, the team's or one person's", () => {
    const id = "c0000000-0000-4000-8000-000000000001";
    for (const read of [leadsQuery, teamMerchantsQuery]) expect([undefined, "team", id, "ali", `${id}x`].map((whose) => read({ whose }).whose)).toEqual([undefined, "team", id, undefined, undefined]);
  });

  it("the month and the order of a manager's people", () => {
    expect(peopleQuery({ month: "2026-12", sort: "paying_down" })).toEqual({ month: "2026-12", sort: "paying_down" });
    expect(peopleQuery({ month: "2026-13", sort: "bonus_down" })).toEqual({ month: undefined, sort: "name_up" });
  });

  it("reads an employee's merchants the same way: no search, and nobody else's", () => {
    expect(teamMerchantsQuery({ stage: "no_store", page: "2" })).toEqual({ stage: "no_store", page: 2 });
    expect(teamMerchantsQuery({ stage: "quiet", page: "x", search: "Hoda", memberId: "1", scope: "team" })).toEqual({ stage: undefined, page: 1 });
  });

  it("says why a list of merchants is empty", () => {
    expect(emptyMerchants({ stage: "active", search: "rose", found: 2 })).toBe("notInStage");
    expect(emptyMerchants({ stage: "active", search: "rose", found: 0 })).toBe("noMatch");
    expect(emptyMerchants({ stage: undefined, search: "rose", found: 0 })).toBe("noMatch");
    expect(emptyMerchants({ stage: "active", search: undefined, found: 9 })).toBe("noneInStage");
  });

  it("offers 7 and 30 days", () => {
    expect(["7", "30", "8", undefined].map((days) => overviewDays({ days }))).toEqual([7, 30, 30, 30]);
  });

  it("writes only what is set", () => {
    expect(listHref("/merchants", { stage: undefined, search: "a b&c", page: 1 })).toBe("/merchants?search=a+b%26c");
    expect(listHref("/commissions", { month: "2026-12", page: 2 })).toBe("/commissions?month=2026-12&page=2");
    expect(listHref("/commissions", {})).toBe("/commissions");
  });

  it("shows a page past the end as the last one", () => {
    expect([pageOf(1, 0, 25), pageOf(9, 60, 25), pageOf(2, 60, 25)]).toEqual([
      { page: 1, pages: 1 },
      { page: 3, pages: 3 },
      { page: 2, pages: 3 },
    ]);
  });
});
