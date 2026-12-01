import { nicheForIndustry } from "@workspace/lib/stores/niche";

/**
 * The niche signup saves (owner, 2026-11-15): optional, and only a known
 * niche of the chosen industry (`industryId`: the STORE_INDUSTRIES industry
 * of the pick, or its parent for a catalogue pick, see `signupIndustry`).
 * Free text has no industry, so no niche; anything else (another industry's
 * niche, "Something else", a made-up id) is dropped, never an error, so the
 * niche can't block signup.
 */
export function signupNiche(input: { industryId: string | null; niche?: unknown }): string | null {
  return input.industryId ? nicheForIndustry(input.niche, input.industryId) : null;
}
