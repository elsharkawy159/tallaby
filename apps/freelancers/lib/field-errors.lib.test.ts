import { describe, expect, it } from "vitest";
import { freelancerWelcomeSchema } from "@workspace/lib/freelancers";
import { fieldErrors } from "./field-errors.lib";

describe("fieldErrors", () => {
  it("names each wrong field once, in the order of the form", () => {
    expect(fieldErrors(freelancerWelcomeSchema, { displayName: " ", jobTitle: "Designer", country: "", whatsapp: "" })).toEqual(["displayName", "country", "whatsapp"]);
  });

  it("is empty for a valid form", () => {
    expect(fieldErrors(freelancerWelcomeSchema, { displayName: "منى", jobTitle: "مصممة", country: "EG", whatsapp: "01012345678" })).toEqual([]);
  });
});
