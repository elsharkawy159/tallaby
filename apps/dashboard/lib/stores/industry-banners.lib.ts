import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import { applyHeroBanners, findHeroBanners, withLiquidHeroAlt } from "@workspace/store-sections/hero-banners";
import type { StockPhoto } from "@/lib/stock-photos/stock-photos.lib";

/**
 * The banners a new store starts with, from the industry picked at signup
 * (owner, 2026-12-04): photos of that trade, with no people or body parts.
 * A new store goes live with its first product, so nobody reviews them first:
 *
 * - every store industry has photos found on Pexels and checked by eye
 *   (`CHECKED`), the same rule as template photos (no people, body parts,
 *   brands or lettering);
 * - any other industry (a service, the seller's own words) is searched on
 *   Pexels, and only photos whose description names no person are used
 *   (`isBannerSafe`); with none, the template's neutral photos stay.
 *
 * Pure: no network and no database here.
 */

/** Pexels photo ids by STORE_INDUSTRIES id, or by a signup catalogue id where its trade looks different. Two or three each. */
const CHECKED: Readonly<Record<string, readonly number[]>> = {
  fashion: [5698851, 7679454, 6068961],
  "shoes-bags": [6650001, 9992898],
  electronics: [7241444, 3394659],
  "mobile-accessories": [4387770, 33384206, 5208870],
  beauty: [7256060, 8049849, 7712467],
  perfumes: [8361487, 6693891, 7814535],
  home: [18470969, 36777534, 6980724],
  kitchen: [18288702, 7166645, 20430670],
  food: [5965952, 4589144, 7890015],
  sweets: [4113305, 2478330, 28869126],
  kids: [3661201, 33971311, 34817526],
  sports: [19025674, 4162451],
  jewelry: [4155254, 4155247],
  books: [7657973, 4219040, 6554538],
  health: [7615619, 8844558, 11441227],
  pets: [8434633, 26612978, 5482637],
  auto: [15763805, 29132800, 39813049],
  handmade: [7984849, 13975271, 5485119],
  "digital-products": [8533362, 8533363, 8533396],
};

export const MAX_INDUSTRY_BANNERS = 3;

const photoUrl = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=2000`;

/** The checked banners of a pick, else of its industry; null when neither has any. */
export function checkedBanners(industryPick: string | null, industryId: string | null): string[] | null {
  const ids = [industryPick, industryId].flatMap((key) => (key && Object.hasOwn(CHECKED, key) ? [CHECKED[key]!] : []))[0];
  return ids ? ids.map(photoUrl) : null;
}

/** "General store" and the like: the template's own neutral photos already fit. */
const NEUTRAL = new Set(["general store", "wholesale", "import & export", "other"]);

/** What to search Pexels for, or null (Pexels is searched in English only). */
export function bannerQuery(categoryEn: string | null): string | null {
  const query = categoryEn?.replace(/\s+/g, " ").trim().slice(0, 60).toLowerCase() ?? "";
  return query && !NEUTRAL.has(query) && !/[^ -~]/.test(query) ? query : null;
}

/** Words in a photo's description that mean a person, a body part, or something an unreviewed banner must not show. */
const UNSAFE = new RegExp(
  `\\b(?:${[
    "persons?|people|humans?|m[ae]n|wom[ae]n|males?|females?|girls?|boys?|child|children|kids?|bab(?:y|ies)|infants?|toddlers?|teen(?:s|agers?)?|adults?|seniors?",
    "fathers?|mothers?|dads?|moms?|parents?|daughters?|sons?|sisters?|brothers?|famil(?:y|ies)|couples?|friends?|lad(?:y|ies)|guys?|brides?|grooms?",
    "models?|portraits?|selfies?|crowds?|teams?|groups?|someone|individuals?|silhouettes?|mannequins?|statues?|sculptures?",
    "workers?|employees?|technicians?|engineers?|farmers?|mechanics?|teachers?|students?|tutors?|doctors?|nurses?|chefs?|baristas?|waiters?|artists?|musicians?|photographers?|designers?|craftsm[ae]n|artisans?|athletes?|players?|runners?|travell?ers?|tourists?|pilgrims?|customers?|shoppers?|vendors?|drivers?|colleagues?|businessm[ae]n|businesswom[ae]n",
    "faces?|facial|hands?|fingers?|fingertips?|nails?|manicures?|arms?|wrists?|legs?|knees?|feet|foot|barefoot|ankles?|toes?|necks?|shoulders?|chests?|skin|lips?|eyes?|hair|beards?|bod(?:y|ies)|torsos?|tattoos?",
    "smiling|laughing|wearing|worn|holding|holds|held|posing|touching|sitting|standing|walking|working|playing|praying|reaching",
    "wines?|beers?|whisk(?:e)?ys?|vodkas?|alcohol(?:ic)?|liquors?|cocktails?|champagnes?|bars?|pubs?|cigarettes?|cigars?|smoking|pork|bacon|lingerie|bikinis?|underwear|swimsuits?|guns?|rifles?|weapons?|crosses|crucifix|church(?:es)?|idols?",
  ].join("|")})\\b`,
  "i",
);

/** A photo with no description can't be judged, so it is never used. */
export const isBannerSafe = (alt: string) => Boolean(alt.trim()) && !UNSAFE.test(alt);

/** Wide, safe photos, one per photographer (a photographer's results are often one shoot). */
export function pickSearchedBanners(photos: readonly StockPhoto[]): string[] {
  const seen = new Set<string>();
  return photos
    .filter((photo) => photo.width >= photo.height * 1.3 && isBannerSafe(photo.alt))
    .filter((photo) => !seen.has(photo.photographer) && seen.add(photo.photographer))
    .slice(0, MAX_INDUSTRY_BANNERS)
    .map((photo) => photoUrl(Number(photo.id)));
}

/** The photo's description in the store's default language, the other one as its translation (the trade's name: it is what the photos show). */
function withAlt(node: ComponentNode, ids: ReadonlySet<string>, alt: { ar: string; en: string }, locale: "ar" | "en"): ComponentNode {
  const children = node.children.map((child) => withAlt(child, ids, alt, locale));
  if (!ids.has(node.id)) return { ...node, children };
  const other = locale === "ar" ? "en" : "ar";
  const translations = (node.props.translations ?? {}) as Record<string, Record<string, unknown> | undefined>;
  return { ...node, children, props: { ...node.props, alt: alt[locale], translations: { ...translations, [other]: { ...translations[other], alt: alt[other] } } } };
}

/** The home sections with these banners in the hero; null when there is no photo hero to fill. */
export function withIndustryBanners(
  sections: readonly SectionInstance[],
  urls: readonly string[],
  alt: { ar: string; en: string },
  locale: "ar" | "en",
  isNotHero: (designId: string) => boolean,
): SectionInstance[] | null {
  const hero = urls.length ? findHeroBanners(sections, isNotHero) : null;
  if (!hero) return null;
  if (hero.engine === "liquid") {
    // A Liquid hero (Tallaby Classic since v11): its slide blocks take the banners, then their description.
    const filled = applyHeroBanners(sections, hero, urls);
    const after = findHeroBanners(filled, isNotHero);
    return after ? withLiquidHeroAlt(filled, after, alt) : filled;
  }
  const ids = new Set(hero.imageIds);
  return applyHeroBanners(sections, hero, urls).map((section) =>
    section.id === hero.sectionId && section.componentTree ? { ...section, componentTree: section.componentTree.map((node) => withAlt(node, ids, alt, locale)) } : section,
  );
}
