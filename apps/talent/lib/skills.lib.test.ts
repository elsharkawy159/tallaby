import { describe, expect, it } from "vitest";
import { FREELANCER_MAX_SKILLS } from "@workspace/lib/freelancers";
import { addSkills } from "./skills.lib";

describe("addSkills", () => {
  it("splits on commas in both languages and on new lines", () => {
    expect(addSkills(["SEO"], " Canva, تصوير، مونتاج\nMeta Ads ")).toEqual(["SEO", "Canva", "تصوير", "مونتاج", "Meta Ads"]);
  });

  it("skips empty and repeated skills, whatever their case", () => {
    expect(addSkills(["SEO"], "seo, ,Canva,canva")).toEqual(["SEO", "Canva"]);
  });

  it("stops at the limit", () => {
    const many = Array.from({ length: 20 }, (_, i) => `skill ${i}`).join(",");
    expect(addSkills([], many)).toHaveLength(FREELANCER_MAX_SKILLS);
    expect(addSkills(["a"], many, 3)).toHaveLength(3);
  });
});
