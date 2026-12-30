import { expect, it } from "vitest";
import { nextPath } from "@/lib/auth/next-path.lib";
import { isActiveLink, NAV } from "./nav.lib";

it("lights the page and the pages under it, never a look-alike", () => {
  expect(isActiveLink("/merchants", "/merchants")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants/1")).toBe(true);
  expect(isActiveLink("/merchants", "/merchants-old")).toBe(false);
});

it("someone sent to sign in from a menu page comes back to it", () => {
  for (const { href } of NAV) expect(nextPath(href, "")).toBe(href);
});
