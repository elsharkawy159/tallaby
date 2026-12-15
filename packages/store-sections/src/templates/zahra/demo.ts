/**
 * Zahra's demo store and own content: the fashion jewelry pack's shop
 * (Hilya), as the tree look had it, so the template and the niche's edition
 * stay one store. The content is the pack's copy and photos with the kit's
 * derived slots filled (`withKitDerivations`, the same fallbacks
 * `applyEdition` uses); the demo is the pack's catalogue without ratings (a
 * template shows no invented figures). Photos and copy: the pack's header.
 * No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { FASHION_JEWELRY } from "../editions/packs/jewelry/fashion-jewelry";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(FASHION_JEWELRY.copy, FASHION_JEWELRY.photos, FASHION_JEWELRY.demo, KIT_SLOTS);

/** Hilya's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...FASHION_JEWELRY.demo, products: FASHION_JEWELRY.demo.products.map((product) => ({ ...product, rating: null })) };
