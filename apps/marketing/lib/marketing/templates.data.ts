/**
 * The theme catalog's industries by short code (categoryCode in templates.lib.ts), in the order they are listed.
 * "la" is the landing themes (ROADMAP F-132): a separate kind, not an industry, listed last.
 */
export const INDUSTRY_CODES = ["fa", "el", "be", "ho", "fo", "jw", "ki", "sp", "au", "ac", "di", "ge", "la"] as const;
export type IndustryCode = (typeof INDUSTRY_CODES)[number];
