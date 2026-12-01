/** Moved to @workspace/store-editor (shared with the admin app); re-exported for the dashboard. */
export * from "@workspace/store-editor/lib/industries.lib";

/**
 * The signup form's free-text industry: the seller's own words (the industry
 * search's «Use "…"» tile, or the "Other" card of older tabs). The signup
 * catalogue is `industry-catalog.lib.ts` (owner, 2026-12-01); the full
 * STORE_INDUSTRIES stays for store settings, the editor and template matching.
 */
export const OTHER_INDUSTRY_ID = "other";
