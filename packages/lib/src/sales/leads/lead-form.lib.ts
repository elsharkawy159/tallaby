/** The fields of a lead as they are typed (ROADMAP.md F-202d), and what of them changed. */
import type { LeadDetail, LeadInput } from "./leads.lib";

export const LEAD_FORM_FIELDS = ["businessName", "contactName", "phone", "email", "industry", "city", "website", "source", "score", "nextFollowUp", "socialLinks", "note"] as const;
export type LeadFormField = (typeof LEAD_FORM_FIELDS)[number];
/** One of each is enough. */
export const LEAD_NEEDS = [["businessName", "contactName"], ["phone", "email"]] as const satisfies readonly (readonly LeadFormField[])[];
export type LeadForm = Record<LeadFormField, string>;

export const leadForm = (lead: Pick<LeadDetail, LeadFormField>): LeadForm => ({
  ...(Object.fromEntries(LEAD_FORM_FIELDS.map((field) => [field, String(lead[field] ?? "")])) as LeadForm),
  socialLinks: lead.socialLinks.join("\n"),
});
export const isSameForm = (a: LeadForm, b: LeadForm) => LEAD_FORM_FIELDS.every((field) => a[field] === b[field]);

/** What a lead can't be without: one of its names, and a phone or an email. */
export const missingOf = (form: LeadForm): LeadFormField[] => LEAD_NEEDS.flatMap((fields) => (fields.some((field) => form[field].trim()) ? [] : [...fields]));

/** Only what changed goes to the server, so an old value that wouldn't pass today never stops another field. */
export function changesOf(form: LeadForm, base: LeadForm): { fields: LeadInput } | { wrong: LeadFormField[] } {
  const fields: LeadInput = {};
  for (const field of LEAD_FORM_FIELDS) {
    if (form[field] === base[field]) continue;
    const typed = form[field].trim();
    if (field === "score") {
      if (typed && !/^\d{1,3}$/.test(typed)) return { wrong: [field] };
      fields.score = typed ? Number(typed) : null;
    } else if (field === "socialLinks") fields.socialLinks = typed.split("\n").map((link) => link.trim()).filter(Boolean);
    else if (field === "industry") fields.industry = (typed || null) as LeadInput["industry"];
    else fields[field] = typed || null;
  }
  return { fields };
}

/**
 * Somebody saved while this form was being filled in: what was typed stays, every other field
 * shows what is saved now. `theirs`: the fields somebody else changed and this form had otherwise.
 */
export function rebaseForm(form: LeadForm, base: LeadForm, saved: LeadForm): { form: LeadForm; theirs: LeadFormField[] } {
  const typed = Object.fromEntries(LEAD_FORM_FIELDS.filter((field) => form[field] !== base[field]).map((field) => [field, form[field]]));
  return { form: { ...saved, ...typed }, theirs: LEAD_FORM_FIELDS.filter((field) => saved[field] !== base[field] && saved[field] !== form[field]) };
}
