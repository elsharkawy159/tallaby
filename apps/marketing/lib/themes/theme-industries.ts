import type { IndustryCode } from "@/lib/marketing/templates.data";

/** Each industry's collection page: /collections/<id>. Permanent once live. */
export const INDUSTRY_COLLECTIONS: Record<IndustryCode, string> = {
  fa: "fashion",
  el: "electronics",
  be: "beauty",
  ho: "home",
  fo: "food",
  jw: "jewelry",
  ki: "kids",
  sp: "sports",
  au: "cars",
  ac: "phone-accessories",
  di: "digital-products",
  ge: "more",
  la: "landing-pages",
};

/** What a store with any theme gets (`themes.theme.every.*`); theme-collections.test.ts checks it in every theme. */
export const EVERY_THEME = ["languages", "phone", "product", "wishlist", "contact"] as const;
export type EveryThemeItem = (typeof EVERY_THEME)[number];

/** A theme's list of `EVERY_THEME`: a landing theme ("la", ROADMAP F-132) sells one product and has no product cards, so no wishlist button. */
export function everyThemeItems(category: IndustryCode): readonly EveryThemeItem[] {
  return category === "la" ? EVERY_THEME.filter((item) => item !== "wishlist") : EVERY_THEME;
}
