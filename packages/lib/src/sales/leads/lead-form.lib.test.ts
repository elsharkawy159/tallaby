import { expect, it } from "vitest";
import { leadForm, missingOf, rebaseForm } from "./lead-form.lib";

const lead = { businessName: "Hoda", contactName: null, phone: "01012345678", email: null, industry: null, city: "Giza", website: null, source: null, score: null, nextFollowUp: null, socialLinks: [], note: "Old" };

it("somebody saved meanwhile: what was typed stays, the rest follows, and what differs is named", () => {
  const base = leadForm(lead);
  const saved = leadForm({ ...lead, city: "Tanta", phone: "01112345678" });
  // The city was typed by both; the note only here; the phone only there.
  expect(rebaseForm({ ...base, city: "Cairo", note: "New" }, base, saved)).toEqual({ form: { ...saved, city: "Cairo", note: "New" }, theirs: ["phone", "city"] });
  expect(rebaseForm({ ...base, city: "Tanta" }, base, leadForm({ ...lead, city: "Tanta" })).theirs, "both typed the same").toEqual([]);
  expect(rebaseForm({ ...base, note: "New" }, base, base)).toEqual({ form: { ...base, note: "New" }, theirs: [] });
});

it("a lead needs a name, and a phone or an email", () => {
  const form = leadForm(lead);
  expect(missingOf(form)).toEqual([]);
  expect(missingOf({ ...form, businessName: " ", phone: "" })).toEqual(["businessName", "contactName", "phone", "email"]);
  expect(missingOf({ ...form, businessName: "", contactName: "Hoda", phone: "", email: "a@example.test" })).toEqual([]);
});
