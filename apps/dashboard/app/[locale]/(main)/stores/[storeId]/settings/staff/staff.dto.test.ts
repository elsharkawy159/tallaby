import { describe, expect, it } from "vitest";
import { addStaffInputSchema, changeStaffAccessInputSchema, removeStaffInputSchema, staffErrorKey } from "./staff.dto";

const ID = "11111111-1111-4111-8111-111111111111";

describe("staff inputs", () => {
  it("accepts an email and a role, and nothing else", () => {
    expect(addStaffInputSchema.safeParse({ email: " a@b.co ", role: "orders" }).data).toEqual({ email: "a@b.co", role: "orders" });
    expect(addStaffInputSchema.safeParse({ email: "a@b.co", role: "owner" }).success).toBe(false);
    expect(addStaffInputSchema.safeParse({ email: "a@b.co", role: "orders", sellerId: ID }).success).toBe(false);
  });

  it("takes a person's own switches, but never an empty or huge list", () => {
    const input = { staffId: ID, role: "orders" };
    expect(changeStaffAccessInputSchema.safeParse({ ...input, switches: ["orders.view"] }).success).toBe(true);
    expect(changeStaffAccessInputSchema.safeParse({ ...input, switches: [] }).success).toBe(false);
    expect(changeStaffAccessInputSchema.safeParse({ ...input, switches: Array(61).fill("orders.view") }).success).toBe(false);
    expect(addStaffInputSchema.safeParse({ email: "a@b.co", role: "orders", switches: "orders.view" }).success).toBe(false);
  });

  it("needs a uuid staff id", () => {
    expect(changeStaffAccessInputSchema.safeParse({ staffId: "x", role: "website" }).success).toBe(false);
    expect(removeStaffInputSchema.safeParse({ staffId: ID }).success).toBe(true);
    expect(removeStaffInputSchema.safeParse({ staffId: ID, storeId: ID }).success).toBe(false);
  });

  it("maps every service error to a message key", () => {
    expect(staffErrorKey("seat_limit")).toBe("seatLimit");
    expect(staffErrorKey("store_not_found")).toBe("notFound");
    expect(staffErrorKey("own_email")).toBe("ownEmail");
  });
});
