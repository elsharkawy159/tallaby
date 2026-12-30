import { describe, expect, it } from "vitest";
import { nextPath, pageRedirect, usesSession } from "./page-access.lib";

const none = new URLSearchParams();

describe("nextPath", () => {
  it.each(["/team", "/team/jobs", "/team/applications/0b8f7a4e-0000-4000-8000-000000000001"])("keeps %s", (path) => expect(nextPath(path)).toBe(path));
  it.each([null, undefined, ["/team/jobs"], "", "/", "/jobs", "/teams", "https://evil.example", "//evil.example", "/team//evil.example", "/team/../jobs", "/team/jobs?x=1", "/team/\\evil", "/en/team"])("sends %s to the overview", (path) => expect(nextPath(path)).toBe("/team"));
});

describe("pageRedirect", () => {
  it("asks for a sign-in on the team's pages and comes back after it", () => {
    expect(pageRedirect("/team", false, none)).toBe("/login");
    expect(pageRedirect("/team/jobs", false, none)).toBe("/login?next=%2Fteam%2Fjobs");
    expect(pageRedirect("/team/jobs", true, none)).toBeNull();
    expect(pageRedirect("/login", true, new URLSearchParams("next=/team/jobs"))).toBe("/team/jobs");
  });
  it("shows the sign-in page again when a page found the session over", () => expect(pageRedirect("/login", true, new URLSearchParams("notice=ended"))).toBeNull());
  it("leaves the public site alone", () => {
    for (const path of ["/", "/jobs", "/jobs/team", "/my-applications", "/privacy"]) {
      expect(pageRedirect(path, false, none)).toBeNull();
      expect(usesSession(path)).toBe(false);
    }
  });
});
