import { describe, expect, it } from "vitest";
import { countStaffSeats, fitsStaffSeats, normalizeStaffEmail, STAFF_EMAIL_MAX_LENGTH } from "./staff.lib";

describe("normalizeStaffEmail", () => {
  it("trims and lower-cases", () => {
    expect(normalizeStaffEmail("  Sara.Ali@Example.COM ")).toBe("sara.ali@example.com");
  });

  it("refuses what isn't an email", () => {
    for (const bad of ["", "a", "a@b", "@example.com", "sara@", "sa ra@example.com", "sara@@example.com", "sara@example..com", null, undefined, 42]) {
      expect(normalizeStaffEmail(bad)).toBeNull();
    }
  });

  it("caps the length at 254", () => {
    const local = "a".repeat(64);
    const domain = `${"b".repeat(STAFF_EMAIL_MAX_LENGTH - local.length - 5)}.com`;
    expect(normalizeStaffEmail(`${local}@${domain}`)).toHaveLength(STAFF_EMAIL_MAX_LENGTH);
    expect(normalizeStaffEmail(`${local}@b${domain}`)).toBeNull();
  });
});

describe("staff seats", () => {
  it("counts distinct open emails only", () => {
    expect(
      countStaffSeats([
        { email: "a@x.com", status: "active" },
        { email: "A@x.com", status: "pending" },
        { email: "b@x.com", status: "pending" },
        { email: "c@x.com", status: "removed" },
        { email: "d@x.com", status: "left" },
      ]),
    ).toBe(2);
  });

  it("lets an email that already has a seat in another store in at the limit", () => {
    expect(fitsStaffSeats({ seatsUsed: 2, emailHasSeat: true, maxStaff: 2 })).toBe(true);
    expect(fitsStaffSeats({ seatsUsed: 2, emailHasSeat: false, maxStaff: 2 })).toBe(false);
    expect(fitsStaffSeats({ seatsUsed: 1, emailHasSeat: false, maxStaff: 2 })).toBe(true);
    expect(fitsStaffSeats({ seatsUsed: 3, emailHasSeat: false, maxStaff: 2 })).toBe(false);
  });
});
