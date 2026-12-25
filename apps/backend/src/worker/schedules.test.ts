import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { intervalMinutes, NOT_SCHEDULED, SCHEDULES, schedulesOf } from "./schedules";

const APPS = { storefront: "ecommerce", dashboard: "dashboard", admin: "admin" } as const;
const routesOf = (folder: string) =>
  readdirSync(path.resolve(__dirname, `../../../${folder}/app/api/cron`), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

describe("schedules", () => {
  it("lists every cron route once, in the app that has it, or says why not", () => {
    for (const [app, folder] of Object.entries(APPS)) {
      const listed = SCHEDULES.filter((schedule) => schedule.app === app).map((schedule) => schedule.name);
      const routes = routesOf(folder).filter((name) => !(name in NOT_SCHEDULED));
      expect([...listed].sort()).toEqual([...routes].sort());
    }
    const names = SCHEDULES.map((schedule) => schedule.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((name) => name in NOT_SCHEDULED)).toEqual([]);
  });

  it("turns on whole groups, none by default, and refuses a typo", () => {
    expect(schedulesOf(undefined)).toEqual([]);
    expect(new Set(schedulesOf(" cleanup, regular ").map((schedule) => schedule.group))).toEqual(new Set(["cleanup", "regular"]));
    expect(schedulesOf("cleanup,regular,money")).toHaveLength(SCHEDULES.length);
    expect(() => schedulesOf("cleanups")).toThrow("unknown group");
  });

  it("knows how often each runs", () => {
    expect(["* * * * *", "*/10 * * * *", "25 * * * *", "5 */3 * * *", "20 5 * * *"].map(intervalMinutes)).toEqual([1, 10, 60, 180, 1440]);
  });

  it("gives up on a call before the next one could stack up behind it", () => {
    for (const schedule of SCHEDULES) expect(schedule.timeoutSeconds).toBeLessThanOrEqual(intervalMinutes(schedule.pattern) * 60);
  });
});
