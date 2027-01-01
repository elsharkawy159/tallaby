import { describe, expect, it } from "vitest";
import { addMonths, paidMonth } from "./paid-month.lib";

describe("paid months", () => {
  it("end on the same day, or the month's last day, and never drift", () => {
    expect([1, 2, 3, 12, 13].map((n) => addMonths("2027-01-31", n))).toEqual(["2027-02-28", "2027-03-31", "2027-04-30", "2028-01-31", "2028-02-29"]);
    expect(addMonths("2027-11-05", 2)).toBe("2028-01-05");
  });

  it("change at 00:00 in Cairo, in winter and summer time", () => {
    expect(paidMonth("2027-01-05", new Date("2027-02-04T21:59:59Z"))).toEqual({ from: "2027-01-05", until: new Date("2027-02-04T22:00:00Z") });
    expect(paidMonth("2027-01-05", new Date("2027-02-04T22:00:00Z")).from).toBe("2027-02-05");
    expect(paidMonth("2027-06-05", new Date("2027-07-04T20:59:59Z")).from).toBe("2027-06-05");
    expect(paidMonth("2027-06-05", new Date("2027-07-04T21:00:00Z")).from).toBe("2027-07-05");
  });

  it("hold every day of two years exactly once", () => {
    for (const start of ["2027-01-31", "2027-02-28", "2028-02-29", "2027-12-30"])
      for (let day = 0; day < 730; day++) {
        const at = new Date(Date.parse(`${start}T12:00:00Z`) + day * 86_400_000);
        const month = paidMonth(start, at);
        expect(month.from <= at.toISOString().slice(0, 10) && at < month.until, `${start} + ${day}`).toBe(true);
      }
  });
});
