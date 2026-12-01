import { describe, expect, it } from "vitest";
import { freeModeOf, freeShippingOverFor, freeSwitchOf } from "./free-delivery.lib";

describe("free delivery switch", () => {
  it("maps the saved value to a mode", () => {
    expect(freeModeOf(null)).toBe("none");
    expect(freeModeOf(0)).toBe("all");
    expect(freeModeOf(500)).toBe("over");
  });

  it("loads off with 'over' picked when there is no free delivery", () => {
    expect(freeSwitchOf(null)).toEqual({ on: false, choice: "over" });
  });

  it("loads on with the saved option", () => {
    expect(freeSwitchOf(0)).toEqual({ on: true, choice: "all" });
    expect(freeSwitchOf(250)).toEqual({ on: true, choice: "over" });
  });

  it("saves null when off, 0 for every order and the amount when over", () => {
    expect(freeShippingOverFor("none", "500")).toBeNull();
    expect(freeShippingOverFor("all", "500")).toBe(0);
    expect(freeShippingOverFor("over", "500")).toBe(500);
    expect(freeShippingOverFor("over", "12,5")).toBe(12.5);
  });

  it("gives null for an empty or invalid amount, so the form can block saving", () => {
    expect(freeShippingOverFor("over", "")).toBeNull();
    expect(freeShippingOverFor("over", "  ")).toBeNull();
    expect(freeShippingOverFor("over", "abc")).toBeNull();
  });
});
