import { expect, it } from "vitest";
import type { Access, CareersRole } from "@workspace/lib/careers";
import { nextPath } from "@/lib/auth/page-access.lib";
import { isActiveLink, navFor, navItems } from "./nav.lib";

const access = (...roles: CareersRole[]): Access => ({ userId: "u", name: "Mona", roles, recruits: [], manages: [] });

it("lights the page and the pages under it, never a look-alike", () => {
  expect(isActiveLink("/team/jobs", "/team/jobs/1")).toBe(true);
  expect(isActiveLink("/team/jobs", "/team/jobs-old")).toBe(false);
  expect(isActiveLink("/team", "/team/jobs")).toBe(false);
});

it("shows only what a role has a use for", () => {
  expect(navFor(access("admin"))).toEqual(["overview", "settings"]);
  expect(navFor(access("interviewer"))).toEqual(["overview", "applications", "board", "interviews"]);
  expect(navFor(access("hr_manager"))).toContain("jobs");
});

it("someone sent to sign in from a menu page comes back to it", () => {
  for (const { href } of navItems(["overview", "jobs", "applications", "board", "interviews", "settings"])) expect(nextPath(href)).toBe(href);
});
