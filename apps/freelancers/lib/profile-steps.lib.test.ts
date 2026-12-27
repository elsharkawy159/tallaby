import { describe, expect, it } from "vitest";
import { profileSteps } from "./profile-steps.lib";

const full = { photoPath: "a/b.webp", jobTitle: "Designer", bio: "Hello", skills: ["Figma"], whatsapp: "+201012345678" };

describe("profileSteps", () => {
  it("is done when everything is there", () => {
    expect(profileSteps(full, { services: 1, works: 1 }).every((step) => step.done)).toBe(true);
  });
  it("points each missing part at its page", () => {
    const missing = profileSteps({ ...full, photoPath: null, bio: "  ", skills: [] }, { services: 0, works: 0 }).filter((step) => !step.done);
    expect(missing.map((step) => [step.key, step.href])).toEqual([
      ["photo", "/profile"],
      ["bio", "/profile"],
      ["skills", "/profile"],
      ["service", "/services/new"],
      ["work", "/portfolio/new"],
    ]);
  });
});
