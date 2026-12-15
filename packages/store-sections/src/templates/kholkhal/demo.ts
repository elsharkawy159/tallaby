/**
 * Kholkhal's demo store and own content: the hair accessories pack's shop
 * (Fyonka), as the tree look had it, so the template and the niche's edition
 * stay one store. The content is the pack's copy and photos with the kit's
 * derived slots filled (`withKitDerivations`, the same fallbacks
 * `applyEdition` uses); the demo is the pack's catalogue without ratings (a
 * template shows no invented figures). Photos and copy: the pack's header.
 * No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { HAIR_ACCESSORIES } from "../editions/packs/jewelry/hair-accessories";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(HAIR_ACCESSORIES.copy, HAIR_ACCESSORIES.photos, HAIR_ACCESSORIES.demo, KIT_SLOTS);

/** Fyonka's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...HAIR_ACCESSORIES.demo, products: HAIR_ACCESSORIES.demo.products.map((product) => ({ ...product, rating: null })) };
