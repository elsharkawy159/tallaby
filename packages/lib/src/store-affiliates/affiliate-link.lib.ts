/** An affiliate's link (0237, ROADMAP.md F-199). No imports: every store page loads this file. */

/** Ends the link. Not `ref`: Souq's links and the seller referrals (F-37) use that one. */
export const AFFILIATE_PARAM = "aff";
export const AFFILIATE_CODE = /^[a-z0-9][a-z0-9-]{2,39}$/;

/** Lowercase and trimmed, or null when it isn't a possible code. */
export function parseAffiliateCode(value: unknown): string | null {
  const code = typeof value === "string" ? value.trim().toLowerCase() : "";
  return AFFILIATE_CODE.test(code) ? code : null;
}
