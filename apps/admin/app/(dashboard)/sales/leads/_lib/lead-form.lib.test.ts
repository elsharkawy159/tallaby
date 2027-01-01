import { expect, it } from "vitest";
import { changesOf, leadForm } from "./lead-form.lib";

const lead = { businessName: "Hoda", contactName: null, phone: "01012345678", email: null, industry: "fashion" as const, city: "Giza", website: null, source: null, score: 0, nextFollowUp: null, socialLinks: ["a.test", "b.test"], note: null };

it("sends only what changed, and an emptied field as nothing", () => {
  const base = leadForm(lead);
  expect(base).toMatchObject({ score: "0", contactName: "", socialLinks: "a.test\nb.test" });
  expect(changesOf(base, base)).toEqual({ fields: {} });
  expect(changesOf({ ...base, city: " ", score: "", industry: "", socialLinks: "a.test\n\n c.test " }, base)).toEqual({ fields: { city: null, score: null, industry: null, socialLinks: ["a.test", "c.test"] } });
  expect(changesOf({ ...base, score: "80" }, base)).toEqual({ fields: { score: 80 } });
  for (const score of ["8.5", "-1", "1e2", "٨٠ً"]) expect(changesOf({ ...base, score }, base)).toEqual({ wrong: ["score"] });
});
