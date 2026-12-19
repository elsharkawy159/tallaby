import { describe, expect, it } from "vitest";
import { formFromProfile, formToInput, invalidFields, mediaBuyersReturnPath } from "./media-buyers.lib";

const valid = () => ({
  ...formFromProfile(null, "ali@example.com"),
  displayName: "Ali Hassan",
  yearsExperience: "3",
  about: "I run Meta and TikTok ads for online stores.",
  phone: "01012345678",
});

describe("media buyers form helpers", () => {
  it("prefills the session email on a new profile", () => {
    expect(formFromProfile(null, "ali@example.com").email).toBe("ali@example.com");
  });

  it("accepts a complete form", () => {
    expect(invalidFields(valid())).toEqual([]);
  });

  it("names the failing fields", () => {
    const bad = { ...valid(), displayName: "A", phone: "123", yearsExperience: "abc", links: { ...valid().links, whatsapp: "http://x.com" } };
    expect(invalidFields(bad).sort()).toEqual(["displayName", "links", "phone", "yearsExperience"]);
  });

  it("drops empty links and keeps filled ones", () => {
    const input = formToInput({ ...valid(), links: { ...valid().links, website: "https://ali.example.com" } });
    expect(input.links).toEqual({ website: "https://ali.example.com" });
  });

  it("returns to the page in the buyer's language", () => {
    expect(mediaBuyersReturnPath("en")).toBe("/en/media-buyers");
    expect(mediaBuyersReturnPath("ar")).toBe("/media-buyers");
    expect(mediaBuyersReturnPath("//evil.com")).toBe("/media-buyers");
    expect(mediaBuyersReturnPath(null)).toBe("/media-buyers");
  });
});
