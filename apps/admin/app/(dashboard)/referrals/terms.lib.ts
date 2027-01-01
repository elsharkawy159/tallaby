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

/** When no answer came back: the connection is cut, or the page is older than the server. */
export const NO_ANSWER = "Something went wrong. Check your connection and try again.";

/** Merchants a partner would earn from again that also count for an employee: why the admin is asked, and the tick. */
export const rewardBothTexts = (merchants: number) => ({
  why: `This partner would earn again from ${count(merchants, "merchant that also counts", "merchants that also count")} for an employee. Reward both, and each gets theirs, also for a first payment still to come.`,
  label: merchants === 1 ? "Reward both for this merchant" : `Reward both for these ${number(merchants)} merchants`,
});

/** What a change does to the current merchants, before it is saved. */
export function previewLines(appliesTo: TermsAppliesTo, { touched, stops, starts }: Pick<TermsPreview, "touched" | "stops" | "starts">): string[] {
  if (appliesTo === "new") return ["Only merchants who sign up from now on. No current merchant changes."];
  return [
    touched === 0 ? "No current merchant changes." : `Changes ${count(touched, "current merchant", "current merchants")}, for what they pay from now on.`,
    ...(stops ? [`${count(stops, "merchant stops", "merchants stop")} earning them commission, because the new time is already over.`] : []),
    ...(starts ? [`${count(starts, "merchant starts", "merchants start")} earning them commission again.`] : []),
  ];
}
