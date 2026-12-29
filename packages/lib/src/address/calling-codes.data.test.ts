import { describe, expect, it } from "vitest";
import { ALL_CALLING_CODES, joinPhone, splitPhone } from "./calling-codes.data";
import { normalizeForeignPhone } from "./phone.lib";

describe("the country code list", () => {
  it("leaves a number of the store's own country as typed", () => {
    expect(splitPhone("01012345678", "EG")).toEqual({ country: "EG", local: "01012345678" });
    expect(joinPhone("EG", "01012345678", "EG")).toBe("01012345678");
  });

  it("joins a foreign number, without the leading zero, into one the order accepts", () => {
    expect(joinPhone("GB", "07911 123456", "EG")).toBe("+447911 123456");
    expect(normalizeForeignPhone(joinPhone("GB", "07911 123456", "EG"))).toBe("+447911123456");
    expect(normalizeForeignPhone(joinPhone("AE", "٠٥٠١٢٣٤٥٦٧", "EG"))).toBe("+971501234567");
    expect(joinPhone("GB", "+971501234567", "EG")).toBe("+971501234567");
  });

  it("shows a saved number under its own country", () => {
    expect(splitPhone("+447911123456", "EG")).toEqual({ country: "GB", local: "7911123456" });
    expect(splitPhone("+12025550123", "EG")).toEqual({ country: "US", local: "2025550123" });
    expect(splitPhone("+18682345678", "EG")).toEqual({ country: "TT", local: "2345678" });
  });

  it("has only plain codes", () => {
    for (const [iso, code] of Object.entries(ALL_CALLING_CODES)) expect(`${iso}${code}`).toMatch(/^[A-Z]{2}[1-9]\d{0,3}$/);
  });
});
