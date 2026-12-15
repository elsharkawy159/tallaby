/**
 * Alwan's demo store and its own content (`fashion-bold` with no niche pack):
 * the pants-jeans pack's shop (Qassa), one source for the template and its
 * edition, as the tree look had it. Its photos and copy are the pack's
 * (`editions/packs/fashion/pants-jeans.ts`, checked there).
 *
 * One change to the pack's catalogue order (newest first): the best seller
 * leads it, so the home's main grid (best sellers) shows the newest piece,
 * as Hareer's demo does. The pack itself is unchanged.
 * No React here.
 */
import { PANTS_JEANS } from "../editions/packs/fashion/pants-jeans";
import type { LookDefaults } from "../editions/types";
import type { TemplateDemo } from "../types";

export const CONTENT: LookDefaults = {
  ...PANTS_JEANS.copy,
  photos: {
    hero: PANTS_JEANS.photos.hero,
    story: PANTS_JEANS.photos.story,
    banner: PANTS_JEANS.photos.banner,
    ...(PANTS_JEANS.photos.slides && { slides: PANTS_JEANS.photos.slides }),
    ...(PANTS_JEANS.photos.features && { features: PANTS_JEANS.photos.features }),
  },
};

const sold = (product: TemplateDemo["products"][number]) => product.sold90 ?? 0;
const best = PANTS_JEANS.demo.products.reduce((top, product) => (sold(product) > sold(top) ? product : top));

export const DEMO: TemplateDemo = { ...PANTS_JEANS.demo, products: [best, ...PANTS_JEANS.demo.products.filter((product) => product !== best)] };
