import { describe, expect, it } from "vitest";
import { dailyCapFor, replyAllowance } from "./period.lib";

describe("replyAllowance", () => {
  it("has the product plan's numbers", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(replyAllowance("basic", now)).toEqual({ period: "2026-12", limit: 1000, resetsAt: new Date("2026-12-31T22:00:00Z") });
    expect(replyAllowance("pro", now).limit).toBe(4000);
    expect(replyAllowance("free", now, true)).toEqual({ period: "once", limit: 100, resetsAt: null });
    expect(replyAllowance("free", now).limit).toBe(0);
  });

  it("changes month at 00:00 Cairo, in winter and in summer time", () => {
    expect(replyAllowance("basic", new Date("2026-12-31T21:59:59Z")).period).toBe("2026-12");
    expect(replyAllowance("basic", new Date("2026-12-31T22:00:00Z")).period).toBe("2027-01");
    expect(replyAllowance("basic", new Date("2027-06-30T20:59:59Z"))).toMatchObject({ period: "2027-06", resetsAt: new Date("2027-06-30T21:00:00Z") });
    expect(replyAllowance("basic", new Date("2027-06-30T21:00:00Z")).period).toBe("2027-07");
  });
});

it("caps a day at a tenth of the month, or the seller's own number within it", () => {
  expect([dailyCapFor(1000, null), dailyCapFor(4000, null), dailyCapFor(100, null)]).toEqual([100, 400, 10]);
  expect([dailyCapFor(1000, 700), dailyCapFor(1000, 9000)]).toEqual([700, 1000]);
});
