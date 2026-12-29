import { describe, expect, it } from "vitest";
import { permissionsFor } from "@workspace/lib/staff";
import { staffLandingPath } from "./staff-access.lib";

const STORE = "44444444-4444-4444-8444-444444444444";

describe("staffLandingPath (F-09d)", () => {
  it("opens Orders for the roles that may see them", () => {
    expect(staffLandingPath(STORE, permissionsFor("orders"))).toBe(`/stores/${STORE}/orders`);
    expect(staffLandingPath(STORE, permissionsFor("manager"))).toBe(`/stores/${STORE}/orders`);
  });

  it("opens Products for the products role (F-09d)", () => {
    expect(staffLandingPath(STORE, permissionsFor("products"))).toBe(`/stores/${STORE}/products`);
  });

  it("opens the Website overview for the website role (F-09d)", () => {
    expect(staffLandingPath(STORE, permissionsFor("website"))).toBe(`/stores/${STORE}/website`);
  });

  it("opens Marketing tools for a media buyer, and follows a person's own switches (F-196)", () => {
    expect(staffLandingPath(STORE, permissionsFor("media_buyer"))).toBe(`/stores/${STORE}/marketing/tools`);
    expect(staffLandingPath(STORE, permissionsFor("orders", ["reports.view"]))).toBe(`/stores/${STORE}/reports`);
    expect(staffLandingPath(STORE, permissionsFor("orders", ["store.settings"]))).toBe(`/stores/${STORE}/team-access`);
  });
});
