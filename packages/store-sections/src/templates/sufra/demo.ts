/**
 * Sufra's demo store and own content: the tableware pack's shop (Lamma). The
 * tree template had a demo of its own (Sufret Teta, on Pexels photos, with
 * ratings, a budget shelf and an open-box promise); since its niche is
 * tableware and its gallery card already showed the pack, the theme and the
 * niche's edition are now one store. The content is the pack's copy and
 * photos with the kit's derived slots filled (`withKitDerivations`, the same
 * fallbacks `applyEdition` uses); the demo is the pack's catalogue without
 * ratings (a template shows no invented figures). Photos and copy: the
 * pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { TABLEWARE } from "../editions/packs/kitchen/tableware";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(TABLEWARE.copy, TABLEWARE.photos, TABLEWARE.demo, KIT_SLOTS);

/** Lamma's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

const products = TABLEWARE.demo.products.map((product) => ({ ...product, rating: null }));
const best = products.reduce((top, product) => ((product.sold90 ?? 0) > (top.sold90 ?? 0) ? product : top));

/**
 * No ratings: a template shows no invented figures. The most ordered piece
 * leads the list, so the newest product is also one the home's best-sellers
 * grid shows.
 */
export const DEMO = { ...TABLEWARE.demo, products: [best, ...products.filter((product) => product !== best)] };
