import { describe, expect, it } from "vitest";
import { addStaffInputSchema, changeStaffRoleInputSchema, removeStaffInputSchema, staffErrorKey } from "./staff.dto";

const ID = "11111111-1111-4111-8111-111111111111";

describe("staff inputs", () => {
  it("accepts an email and a role, and nothing else", () => {
    expect(addStaffInputSchema.safeParse({ email: " a@b.co ", role: "orders" }).data).toEqual({ email: "a@b.co", role: "orders" });
    expect(addStaffInputSchema.safeParse({ email: "a@b.co", role: "owner" }).success).toBe(false);
    expect(addStaffInputSchema.safeParse({ email: "a@b.co", role: "orders", sellerId: ID }).success).toBe(false);
  });

  it("needs a uuid staff id", () => {
    expect(changeStaffRoleInputSchema.safeParse({ staffId: "x", role: "website" }).success).toBe(false);
    expect(removeStaffInputSchema.safeParse({ staffId: ID }).success).toBe(true);
    expect(removeStaffInputSchema.safeParse({ staffId: ID, storeId: ID }).success).toBe(false);
  });

  it("maps every service error to a message key", () => {
    expect(staffErrorKey("seat_limit")).toBe("seatLimit");
    expect(staffErrorKey("store_not_found")).toBe("notFound");
    expect(staffErrorKey("own_email")).toBe("ownEmail");
  });
});
