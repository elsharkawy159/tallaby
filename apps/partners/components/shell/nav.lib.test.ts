import { expect, it } from "vitest";
import { nextPath } from "@/lib/auth/next-path.lib";
import { isActiveLink, NAV, TEAM_NAV } from "./nav.lib";

it("lights the page and the pages under it, never a look-alike", () => {
  expect(isActiveLink("/merchants", "/merchants")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants/1")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants-old")).toBe(false);
});

it("someone sent to sign in from a menu page comes back to it", () => {
  for (const { href } of NAV) expect(nextPath(href, "")).toBe(href);
});

it("the team's menu lights one page at a time", () => {
  const lit = (at: string) => TEAM_NAV.filter((item) => isActiveLink(item.href, at, item.exact)).map((item) => item.href);
  expect(lit("/team")).toEqual(["/team"]);
  expect(lit("/team/settings")).toEqual(["/team/settings"]);
  expect(lit("/team/invites")).toEqual(["/team/invites"]);
  expect(lit("/team/requests")).toEqual(["/team/requests"]);
  expect(lit("/team/leads/1")).toEqual(["/team/leads"]);
  for (const { href } of TEAM_NAV) expect(nextPath(href, "")).toBe(href);
});
