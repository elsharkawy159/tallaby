/**
 * Marmar's demo store and own content: the furniture pack's shop (Ateek).
 * The tree look had a demo of its own (Marmar: marble tables, lamps, beds and
 * vases on Pexels photos, with ratings); since its niche is furniture and its
 * gallery card already showed the pack, the theme and the niche's edition are
 * now one store, as for Masa and Kasr. The content is the pack's copy and
 * photos with the kit's derived slots filled (`withKitDerivations`, the same
 * fallbacks `applyEdition` uses); the demo is the pack's catalogue without
 * ratings (a template shows no invented figures). Photos and copy: the pack's
 * header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { FURNITURE } from "../editions/packs/home/furniture";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(FURNITURE.copy, FURNITURE.photos, FURNITURE.demo, KIT_SLOTS);

/** Ateek's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

const products = FURNITURE.demo.products.map((product) => ({ ...product, rating: null }));
const best = products.reduce((top, product) => ((product.sold90 ?? 0) > (top.sold90 ?? 0) ? product : top));

/**
 * No ratings: a template shows no invented figures. The most ordered piece
 * leads the list, so the newest product is also one the home's best-sellers
 * grid shows.
 */
export const DEMO = { ...FURNITURE.demo, products: [best, ...products.filter((product) => product !== best)] };
