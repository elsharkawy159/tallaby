/**
 * Karat's demo store and own content: the glasses pack's shop (Bossa). The
 * tree look had a demo of its own (everyday accessories, watches and bags on
 * Pexels photos, with ratings), older than its glasses niche; its gallery
 * card already showed the pack, so the theme and the niche's edition are now
 * one store. The content is the pack's copy and photos with the kit's derived
 * slots filled (`withKitDerivations`, the same fallbacks `applyEdition`
 * uses); the demo is the pack's catalogue without ratings (a template shows
 * no invented figures). Photos and copy: the pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { GLASSES } from "../editions/packs/jewelry/glasses";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(GLASSES.copy, GLASSES.photos, GLASSES.demo, KIT_SLOTS);

/** Bossa's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...GLASSES.demo, products: GLASSES.demo.products.map((product) => ({ ...product, rating: null })) };
