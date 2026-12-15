/**
 * Tibr's demo store and own content: the belts and wallets pack's shop
 * (Seer). The tree look had a demo of its own (a gold and silver workshop on
 * Pexels photos, with ratings), older than its belts and wallets niche; its
 * gallery card already showed the pack, so the theme and the niche's edition
 * are now one store. The content is the pack's copy and photos with the kit's
 * derived slots filled (`withKitDerivations`, the same fallbacks
 * `applyEdition` uses); the demo is the pack's catalogue without ratings (a
 * template shows no invented figures). Photos and copy: the pack's header.
 * No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { BELTS_WALLETS } from "../editions/packs/jewelry/belts-wallets";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(BELTS_WALLETS.copy, BELTS_WALLETS.photos, BELTS_WALLETS.demo, KIT_SLOTS);

/** Seer's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...BELTS_WALLETS.demo, products: BELTS_WALLETS.demo.products.map((product) => ({ ...product, rating: null })) };
