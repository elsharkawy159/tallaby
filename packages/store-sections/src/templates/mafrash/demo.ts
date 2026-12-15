/**
 * Mafrash's demo store and own content: the bedding and textiles pack's shop
 * (Nisma). The tree template had a demo of its own (Mafrash Home, on Pexels
 * photos, with ratings and buyer reviews); since its niche is bedding and its
 * gallery card already showed the pack, the theme and the niche's edition are
 * now one store. The content is the pack's copy and photos with the kit's
 * derived slots filled (`withKitDerivations`, the same fallbacks
 * `applyEdition` uses); the demo is the pack's catalogue without ratings (a
 * template shows no invented figures). Photos and copy: the pack's header.
 * No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { BEDDING_TEXTILES } from "../editions/packs/home/bedding-textiles";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(BEDDING_TEXTILES.copy, BEDDING_TEXTILES.photos, BEDDING_TEXTILES.demo, KIT_SLOTS);

/** Nisma's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...BEDDING_TEXTILES.demo, products: BEDDING_TEXTILES.demo.products.map((product) => ({ ...product, rating: null })) };
