import { describe, expect, it } from "vitest";
import { planBadgeFor } from "./plan-lock.lib";

const HOUR = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

describe("planBadgeFor (F-204)", () => {
  it("names the plan a seller needs, and nothing once they have it", () => {
    expect(["advancedReports", "googleSheets", "developerApi"].map((f) => planBadgeFor({ plan: "free" }, f as "googleSheets"))).toEqual(["basic", "basic", "pro"]);
    expect(planBadgeFor({ plan: "basic" }, "googleSheets")).toBeNull();
    expect(planBadgeFor({ plan: "basic" }, "developerApi")).toBe("pro");
    expect(planBadgeFor({ plan: "pro" }, "developerApi")).toBeNull();
  });

  it("follows the plan's dates, not only its name", () => {
    expect(planBadgeFor({ plan: "pro", planExpiresAt: inHours(-2), planGraceUntil: inHours(-1) }, "googleSheets")).toBe("basic");
    expect(planBadgeFor({ plan: "pro", planExpiresAt: inHours(-2), planGraceUntil: inHours(1) }, "googleSheets")).toBeNull();
  });
});
