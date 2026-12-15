/**
 * Tanzim's demo store and own content: the home organisation pack's shop
 * (Rattib). The tree template had a demo of its own (Tanzim Home, on Pexels
 * photos, with ratings and delivery days); since its niche is home
 * organisation and its gallery card already showed the pack, the theme and
 * the niche's edition are now one store. The content is the pack's copy and
 * photos with the kit's derived slots filled (`withKitDerivations`, the same
 * fallbacks `applyEdition` uses); the demo is the pack's catalogue without
 * ratings (a template shows no invented figures). Photos and copy: the
 * pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { HOME_ORGANISATION } from "../editions/packs/home/home-organisation";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(HOME_ORGANISATION.copy, HOME_ORGANISATION.photos, HOME_ORGANISATION.demo, KIT_SLOTS);

/** Rattib's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

const products = HOME_ORGANISATION.demo.products.map((product) => ({ ...product, rating: null }));
const best = products.reduce((top, product) => ((product.sold90 ?? 0) > (top.sold90 ?? 0) ? product : top));

/**
 * No ratings: a template shows no invented figures. The most ordered product
 * leads the list, so the newest product is also one the home's best-sellers
 * grid shows.
 */
export const DEMO = { ...HOME_ORGANISATION.demo, products: [best, ...products.filter((product) => product !== best)] };
