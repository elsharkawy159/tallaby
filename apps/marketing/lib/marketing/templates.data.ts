/** The theme catalog's industries by short code (categoryCode in templates.lib.ts), in the order they are listed. */
export const INDUSTRY_CODES = ["fa", "el", "be", "ho", "fo", "jw", "ki", "sp", "au", "ac", "ge"] as const;
export type IndustryCode = (typeof INDUSTRY_CODES)[number];
