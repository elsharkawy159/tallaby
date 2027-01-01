import { describe, expect, it } from "vitest";
import { nextPath } from "@/lib/auth/next-path.lib";
import { bottomMenu, isActiveLink, NAV, teamNav } from "./nav.lib";

const ROLES = ["specialist", "manager"] as const;

it("lights the page and the pages under it, never a look-alike", () => {
  expect(isActiveLink("/merchants", "/merchants")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants/1")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants-old")).toBe(false);
});

it("someone sent to sign in from a menu page comes back to it", () => {
  for (const { href } of NAV) expect(nextPath(href, "")).toBe(href);
});

it.each(ROLES)("the menu of a %s holds the pages they can open, in this order", (role) => {
  const own = ["home", "leads", "merchants", "performance", "invites", "requests", "settings"];
  expect(teamNav(role).map(({ key }) => key)).toEqual(role === "manager" ? ["people", ...own] : own);
  for (const { href } of teamNav(role)) expect(nextPath(href, "")).toBe(href);
});

it.each(ROLES)("the menu of a %s lights one page at a time", (role) => {
  const lit = (at: string) => teamNav(role).filter((item) => isActiveLink(item.href, at, item.exact)).map((item) => item.href);
  expect(lit("/team")).toEqual(["/team"]);
  for (const page of ["leads", "merchants", "performance", "invites", "requests", "settings"]) expect(lit(`/team/${page}`)).toEqual([`/team/${page}`]);
  expect(lit("/team/leads/1")).toEqual(["/team/leads"]);
  for (const page of ["/team/people", "/team/people/1"]) expect(lit(page)).toEqual(role === "manager" ? ["/team/people"] : []);
});

describe("the bottom of a phone", () => {
  it("has room for five places", () => {
    expect(bottomMenu(NAV)).toEqual({ places: NAV, more: [] });
  });

  it.each(ROLES)("shows a %s four places and keeps the others under More", (role) => {
    const { places, more } = bottomMenu(teamNav(role));
    expect(places).toHaveLength(4);
    expect([...places, ...more]).toEqual(teamNav(role));
    expect(more.map(({ key }) => key)).toEqual([...(role === "manager" ? ["performance"] : []), "invites", "requests", "settings"]);
  });
});
