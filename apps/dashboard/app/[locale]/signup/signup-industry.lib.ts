import { OTHER_INDUSTRY_ID, STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { findCatalogIndustry } from "@/lib/stores/industry-catalog.lib";
import { INDUSTRY_TEXT_MIN, cleanIndustryText, isForbiddenIndustry } from "@/lib/stores/industry-search.lib";

/** What the setup step sends for the industry: an id, or "other" with the seller's own words. */
export type SignupIndustryInput = { industry: string; industryOther?: string };

export type SignupIndustryChoice =
  | {
      ok: true;
      /** The store category columns (Store settings › General fills the same ones). */
      category: { storeCategory: string | null; storeCategoryAr: string | null };
      /** The STORE_INDUSTRIES industry whose niches apply, if any. */
      industryId: string | null;
      /** The catalogue entry picked under that industry, kept as `stores.settings.industryPick`; null otherwise. */
      industryPick: string | null;
    }
  | { ok: false; error: "industryRequired" | "industryNotAllowed" };

/**
 * The signup industry (owner, 2026-12-01), looked up on the server, never
 * trusted from the client:
 * - a STORE_INDUSTRIES id: its names, as before;
 * - a catalogue entry with a parent industry: the PARENT's names, exactly as
 *   picking that industry does, because everything that reads the category
 *   (template filtering, Store settings › General's industry and niche
 *   chips, the saved niche) only knows the STORE_INDUSTRIES names. The
 *   specific pick is kept as `industryPick` (the entry id); the niche is
 *   checked against the parent;
 * - a catalogue entry without a parent: its own names, like typed words;
 * - "other": the seller's own words, 2–60 characters, refused when they name
 *   something Tallaby can't host. Arabic text goes in the Arabic column only,
 *   so the editor never runs stock-photo searches on it.
 */
export function signupIndustry(input: SignupIndustryInput): SignupIndustryChoice {
  if (input.industry === OTHER_INDUSTRY_ID) {
    const text = cleanIndustryText(input.industryOther);
    if (text.length < INDUSTRY_TEXT_MIN) return { ok: false, error: "industryRequired" };
    if (isForbiddenIndustry(text)) return { ok: false, error: "industryNotAllowed" };
    const category = /[؀-ۿ]/.test(text) ? { storeCategory: null, storeCategoryAr: text } : { storeCategory: text, storeCategoryAr: null };
    return { ok: true, category, industryId: null, industryPick: null };
  }
  const base = STORE_INDUSTRIES.find((i) => i.id === input.industry);
  if (base) return { ok: true, category: { storeCategory: base.en, storeCategoryAr: base.ar }, industryId: base.id, industryPick: null };
  const entry = findCatalogIndustry(input.industry);
  if (!entry) return { ok: false, error: "industryRequired" };
  const parent = STORE_INDUSTRIES.find((i) => i.id === entry.industry);
  return parent
    ? { ok: true, category: { storeCategory: parent.en, storeCategoryAr: parent.ar }, industryId: parent.id, industryPick: entry.id }
    : { ok: true, category: { storeCategory: entry.en, storeCategoryAr: entry.ar }, industryId: null, industryPick: null };
}
