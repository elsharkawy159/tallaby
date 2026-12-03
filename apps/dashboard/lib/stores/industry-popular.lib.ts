/**
 * The signup industry picker's types and its first tiles (owner, 2026-12-01).
 * Kept apart from the full catalogue (`industry-catalog.lib.ts`, loaded on
 * demand) so the signup page ships only these few entries up front. No React here.
 */
import { STORE_INDUSTRIES } from "@workspace/store-editor/lib/industries.lib";

/** The tile icons; the client maps each name to a lucide icon. */
export const INDUSTRY_ICON_NAMES = [
  "store", "shirt", "footprints", "handbag", "luggage", "gem", "watch", "glasses", "sparkles", "droplets",
  "flame", "brush", "heart-pulse", "stethoscope", "laptop", "smartphone", "headphones", "gamepad", "tv",
  "camera", "plug", "printer", "sofa", "lamp", "bed", "house", "moon", "kitchen", "coffee",
  "basket", "beef", "fish", "milk", "croissant", "cake", "cookie", "citrus", "wheat", "soup",
  "toy", "baby", "puzzle", "dumbbell", "bike", "tent", "trophy", "book", "pen", "palette",
  "paw", "car", "gift", "flower", "scissors", "download", "graduation", "briefcase", "package", "truck",
  "wrench", "hammer", "hardhat", "factory", "sprout", "tractor", "music", "plane", "leaf",
] as const;

export type IndustryIconName = (typeof INDUSTRY_ICON_NAMES)[number];

/** One industry a seller can pick at signup. */
export type CatalogIndustry = {
  /** Stable kebab id. A STORE_INDUSTRIES industry keeps its own id. */
  id: string;
  ar: string;
  en: string;
  /** Search words in Arabic and English (synonyms, singulars, what sellers type). */
  keywords: readonly string[];
  icon: IndustryIconName;
  /** The STORE_INDUSTRIES industry it belongs to (niches, templates); itself for one of them. */
  industry?: string;
  /** One of the tiles shown before the seller types. */
  popular?: true;
};

const words = (list: string): readonly string[] => (list ? list.split("|") : []);

/** A STORE_INDUSTRIES industry: its names come from that list, so a pick saves exactly what Store settings saves. */
export function storeIndustryEntry(id: string, icon: IndustryIconName, keywords: string, popular?: true): CatalogIndustry {
  const industry = STORE_INDUSTRIES.find((i) => i.id === id);
  if (!industry) throw new Error(`Unknown store industry: ${id}`);
  return { id, ar: industry.ar, en: industry.en, keywords: words(keywords), icon, industry: id, ...(popular && { popular }) };
}

/** Any other catalogue entry. `keywords` is "|"-separated to keep the file small. */
export function catalogEntry(
  id: string,
  ar: string,
  en: string,
  icon: IndustryIconName,
  industry: string | null,
  keywords: string,
  popular?: true,
): CatalogIndustry {
  return { id, ar, en, keywords: words(keywords), icon, ...(industry && { industry }), ...(popular && { popular }) };
}

/** The tiles before the seller types, in this order (they are also part of the full catalogue). */
export const POPULAR_INDUSTRIES: readonly CatalogIndustry[] = [
  // First in the list (owner, 2026-12-03).
  catalogEntry("general-store", "متجر عام", "General store", "store", null, "عام|متنوع|متجر متنوع|منوعات|كل حاجة|كل شيء|general|variety|general store|everything store", true),
  storeIndustryEntry("fashion", "shirt", "ملابس|لبس|هدوم|أزياء|موضة|clothes|clothing|apparel|fashion", true),
  storeIndustryEntry("shoes-bags", "footprints", "احذية|جزم|شنط|حقائب|shoes|bags|footwear", true),
  storeIndustryEntry("beauty", "sparkles", "تجميل|مكياج|كوزمتكس|بيوتي|cosmetics|makeup|beauty", true),
  catalogEntry("perfumes", "عطور", "Perfumes", "droplets", "beauty", "عطر|برفان|برفانات|perfume|fragrance|cologne|parfum", true),
  storeIndustryEntry("jewelry", "gem", "اكسسوارات|اكسسوار|مجوهرات|حلي|accessories|jewelry|jewellery", true),
  storeIndustryEntry("mobile-accessories", "smartphone", "موبايل|موبايلات|هاتف|هواتف|جوال|جراب|شاحن|phone|mobile|cell phone", true),
  storeIndustryEntry("electronics", "laptop", "الكترونيات|اجهزة|electronics|gadgets|tech", true),
  storeIndustryEntry("home", "sofa", "منزل|بيت|اثاث|ديكور|home|furniture|decor", true),
  storeIndustryEntry("kitchen", "kitchen", "مطبخ|ادوات مطبخ|اجهزة منزلية|kitchen|appliances|cookware", true),
  storeIndustryEntry("food", "basket", "اكل|طعام|اغذية|بقالة|food|grocery|groceries", true),
  storeIndustryEntry("kids", "toy", "اطفال|العاب|لعب|kids|children|toys|baby", true),
  storeIndustryEntry("handmade", "gift", "هاندميد|هاند ميد|يدوي|شغل يدوي|هدايا|handmade|crafts|gifts", true),
];
