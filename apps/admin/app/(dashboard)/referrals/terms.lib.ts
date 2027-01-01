import type { TermsPreview } from "@workspace/lib/admin/server";
import type { PartnerTerms, TermsAppliesTo } from "@workspace/lib/partners";
import { number } from "@/components/admin-ui/format";

const count = (value: number, one: string, many: string) => `${number(value)} ${value === 1 ? one : many}`;

/** What is typed as a whole number from 1 to `max`, or null. */
export function wholeNumber(text: string, max: number): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return value >= 1 && value <= max ? value : null;
}

export const monthsText = (months: number) => count(months, "month", "months");

export const termsText = ({ percent, months }: PartnerTerms) => `${percent}% of each payment, for ${monthsText(months)} from the merchant's sign-up.`;

/** "20% · 12 months". */
export const shortTerms = ({ percent, months }: PartnerTerms) => `${percent}% · ${monthsText(months)}`;

export const othersText = (earning: number) => `${count(earning, "current merchant still earns", "current merchants still earn")} under other terms`;
/** The same beside a partner in the list. */
export const othersShort = (earning: number) => `${count(earning, "merchant", "merchants")} on other terms`;

/** What a change does to the current merchants, before it is saved. */
export function previewLines(appliesTo: TermsAppliesTo, { touched, stops, starts }: TermsPreview): string[] {
  if (appliesTo === "new") return ["Only merchants who sign up from now on. No current merchant changes."];
  return [
    touched === 0 ? "No current merchant changes." : `Changes ${count(touched, "current merchant", "current merchants")}, for what they pay from now on.`,
    ...(stops ? [`${count(stops, "merchant stops", "merchants stop")} earning them commission, because the new time is already over.`] : []),
    ...(starts ? [`${count(starts, "merchant starts", "merchants start")} earning them commission again.`] : []),
  ];
}
