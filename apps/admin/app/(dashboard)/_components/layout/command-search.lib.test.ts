import { describe, expect, it } from "vitest";
import { PAGE_RESULTS_MAX, findPages, serverQuery } from "./command-search.lib";
import { menuPages } from "./sidebar.config";

const hrefs = (query: string) => findPages(query).map((page) => page.href);

describe("findPages", () => {
  it("lists every page before anything is typed", () => {
    expect(hrefs("  ")).toEqual(menuPages.map((page) => page.href));
  });

  it("finds a page by its title, its group's words or its old name", () => {
    expect(hrefs("theme")[0]).toBe("/theme-requests");
    expect(hrefs("seller notif")).toEqual(["/seller-notifications"]);
    expect(hrefs("System")).toContain("/system");
    expect(hrefs("pending")).toContain("/pending-carts");
  });

  it("puts a title that starts with the words first and stops at 8", () => {
    expect(hrefs("se")[0]).toBe("/sellers");
    expect(findPages("e").length).toBeLessThanOrEqual(PAGE_RESULTS_MAX);
    expect(hrefs("zzz")).toEqual([]);
  });
});

describe("serverQuery", () => {
  it("asks the server only from 2 characters", () => {
    expect(serverQuery("")).toBeNull();
    expect(serverQuery(" a ")).toBeNull();
    expect(serverQuery(" ab ")).toBe("ab");
    expect(serverQuery("نو")).toBe("نو");
  });
});
