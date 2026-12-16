import { describe, expect, it } from "vitest";
import { staffLandingPath } from "./staff-access.lib";

const STORE = "44444444-4444-4444-8444-444444444444";

describe("staffLandingPath (F-09d)", () => {
  it("opens Orders for the roles that may see them", () => {
    expect(staffLandingPath(STORE, "orders")).toBe(`/stores/${STORE}/orders`);
    expect(staffLandingPath(STORE, "manager")).toBe(`/stores/${STORE}/orders`);
  });

  it("opens Products for the products role (F-09d)", () => {
    expect(staffLandingPath(STORE, "products")).toBe(`/stores/${STORE}/products`);
  });

  it("keeps the shared store's page for roles whose area isn't open yet", () => {
    expect(staffLandingPath(STORE, "website")).toBe(`/stores/${STORE}/team-access`);
  });
});
