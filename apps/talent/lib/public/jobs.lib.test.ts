import { describe, expect, it } from "vitest";
import { countJobFilters, hasJobFilters, isPlainJobs, jobsHref, parseJobFilters } from "./jobs.lib";

const NONE = { q: "", category: "", place: "", level: "", sort: "new", page: 1 };

describe("job filters", () => {
  it("reads what the address says and drops the rest", () => {
    expect(parseJobFilters({})).toEqual(NONE);
    expect(parseJobFilters({ q: [" logo ", "x"], category: "design", place: "remote", level: "expert", sort: "ending", page: "2" })).toEqual({ q: "logo", category: "design", place: "remote", level: "expert", sort: "ending", page: 2 });
    expect(parseJobFilters({ category: "../a", place: "moon", level: "any", sort: "top", page: "0" })).toEqual(NONE);
  });

  it("writes them back without the defaults", () => {
    expect(jobsHref(parseJobFilters({}))).toBe("/jobs");
    const on = { q: "a&b", category: "design", place: "on_site", level: "beginner", sort: "ending", page: "3" };
    expect(jobsHref(parseJobFilters(on))).toBe("/jobs?q=a%26b&category=design&place=on_site&level=beginner&sort=ending&page=3");
  });

  it("only the plain list is for search engines", () => {
    expect(isPlainJobs(parseJobFilters({}))).toBe(true);
    for (const params of [{ q: "a" }, { category: "design" }, { place: "remote" }, { level: "expert" }, { sort: "ending" }, { page: "2" }]) expect(isPlainJobs(parseJobFilters(params))).toBe(false);
    expect(hasJobFilters(parseJobFilters({ sort: "ending" }))).toBe(false);
    expect(countJobFilters(parseJobFilters({ q: "a", place: "remote", level: "expert" }))).toBe(2);
  });
});
