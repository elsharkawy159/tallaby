import { describe, expect, it } from "vitest";

import { can, SALES_ROLES } from "./index";

describe("sales roles", () => {
  it("a specialist has only their own work", () => {
    expect([...SALES_ROLES.specialist.capabilities].sort()).toEqual(
      ["incentives.own", "invites.send", "leads.own", "merchants.own", "reports.own", "targets.own"],
    );
  });

  it("a manager has the team's work and their own", () => {
    expect([...SALES_ROLES.manager.capabilities].sort()).toEqual([
      "incentives.own",
      "invites.send",
      "leads.assign",
      "leads.own",
      "leads.team",
      "merchants.own",
      "merchants.team",
      "reports.own",
      "reports.team",
      "targets.own",
      "team.performance",
    ]);
  });

  it("answers by capability", () => {
    expect(can("specialist", "leads.own")).toBe(true);
    expect(can("specialist", "leads.team")).toBe(false);
    expect(can("specialist", "leads.assign")).toBe(false);
    expect(can("manager", "team.performance")).toBe(true);
  });
});
