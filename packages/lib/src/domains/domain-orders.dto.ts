/**
 * What a seller sends to buy a domain (F-133d): the registrant contact, checked
 * here before anything reaches name.com. Pure; the checkout form uses it too.
 */
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { z } from "zod";

import { isBlockedDomainCountry } from "./domain-pricing.lib";
import type { NamecomContact } from "./namecom.server";

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    // name.com contacts are Latin script: refuse control characters and anything outside printable ASCII + Latin-1.
    .regex(/^[\x20-\x7E -ÿ]+$/, "latin");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[\x20-\x7E -ÿ]*$/, "latin")
    .optional()
    .transform((value) => (value ? value : undefined));

export const domainContactSchema = z
  .object({
    firstName: text(60),
    lastName: text(60),
    companyName: optionalText(100),
    address1: text(100),
    address2: optionalText(100),
    city: text(60),
    state: text(60),
    zip: text(16),
    country: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/)
      .transform((value) => value.toUpperCase())
      .refine((value) => !isBlockedDomainCountry(value), "blocked_country"),
    phone: z.string().trim().min(5).max(24),
    email: z.string().trim().toLowerCase().email().max(120),
  })
  .transform((contact, ctx) => {
    const phone = parsePhoneNumberFromString(contact.phone, contact.country as CountryCode);
    if (!phone || !phone.isValid()) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "phone" });
      return z.NEVER;
    }
    return { ...contact, phone: phone.number } satisfies NamecomContact;
  });

export type DomainContactInput = z.input<typeof domainContactSchema>;
export type DomainContact = z.output<typeof domainContactSchema>;

/** The field that failed, for the form, or null when the contact is valid. */
export function domainContactErrors(input: unknown): Partial<Record<keyof DomainContactInput, string>> | null {
  const parsed = domainContactSchema.safeParse(input);
  if (parsed.success) return null;
  const errors: Partial<Record<keyof DomainContactInput, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof DomainContactInput | undefined;
    if (key && !errors[key]) errors[key] = issue.message === "blocked_country" ? "blocked_country" : key === "phone" ? "phone" : "invalid";
  }
  return errors;
}
