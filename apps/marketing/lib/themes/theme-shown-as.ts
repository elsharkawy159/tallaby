import type { IndustryCode } from "@/lib/marketing/template-filters.lib";

/**
 * Themes whose trade has no photos and texts of its own yet (NICHE_TEMPLATES
 * status "own"), so their pictures still show something else: swimwear under
 * "Fish & birds". This site lists them by what they show. Remove a row when
 * the trade's pack is made; themes.server.test.ts fails until then.
 */
export const THEME_SHOWN_AS: Record<string, { category: IndustryCode; niche: string | null }> = {
  "fashion-warm": { category: "fa", niche: null },
  safar: { category: "sp", niche: "outdoor-camping" },
  wasla: { category: "ac", niche: "phone-cases" },
  shasha: { category: "el", niche: null },
  roast: { category: "fo", niche: "coffee-beans" },
  "grocery-luxe": { category: "fo", niche: "grocery" },
  "grocery-warm": { category: "fo", niche: "grocery" },
  nada: { category: "be", niche: "skincare" },
  ward: { category: "be", niche: "skincare" },
  "beauty-luxe": { category: "be", niche: "skincare" },
  "kids-bold": { category: "ki", niche: "toys" },
  "kids-luxe": { category: "ki", niche: "toys" },
  "kids-warm": { category: "ki", niche: "toys" },
  doodle: { category: "ki", niche: "toys" },
  sabaha: { category: "sp", niche: null },
};
