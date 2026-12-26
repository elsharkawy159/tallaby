import { describe, expect, it } from "vitest";
import { localInputToIso, toLocalInput } from "./countdown-bar.lib";

describe("countdown bar date field", () => {
  it("keeps the same moment through the field, whatever the time zone", () => {
    const iso = "2027-01-10T20:05:00.000Z";
    expect(toLocalInput(iso)).toMatch(/^2027-01-1\dT\d\d:\d\d$/);
    expect(localInputToIso(toLocalInput(iso))).toBe(iso);
  });

  it("treats an empty or half-typed date as none", () => {
    expect(toLocalInput(null)).toBe("");
    expect(toLocalInput("nope")).toBe("");
    expect(localInputToIso("")).toBeNull();
    expect(localInputToIso("2027-13-90T99:99")).toBeNull();
  });
});
