import { describe, expect, it } from "vitest";
import { joinSchema } from "@workspace/lib/partners";
import { fieldErrors } from "./field-errors.lib";

describe("fieldErrors", () => {
  it("names each wrong field once, in the order of the form", () => {
    expect(fieldErrors(joinSchema, { name: " ", phone: "12", acceptTerms: false })).toEqual(["name", "phone", "acceptTerms"]);
  });

  it("is empty for a valid form", () => {
    expect(fieldErrors(joinSchema, { name: "منى", phone: "٠١٠١٢٣٤٥٦٧٨", acceptTerms: true })).toEqual([]);
  });
});
