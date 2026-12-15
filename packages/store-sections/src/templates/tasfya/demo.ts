/**
 * Tasfya's demo store and own content: the slippers-clogs pack's shop (Zannouba), as
 * the tree look had it, so the template and the niche's edition stay one
 * store. The content is the pack's copy and photos with the kit's derived
 * slots filled (`withKitDerivations`, the same fallbacks `applyEdition` uses);
 * the demo is the pack's catalogue without ratings (a template shows no
 * invented figures). Photos and copy: the pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { SLIPPERS_CLOGS } from "../editions/packs/shoes-bags/slippers-clogs";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(SLIPPERS_CLOGS.copy, SLIPPERS_CLOGS.photos, SLIPPERS_CLOGS.demo, KIT_SLOTS);

/** Zannouba's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...SLIPPERS_CLOGS.demo, products: SLIPPERS_CLOGS.demo.products.map((product) => ({ ...product, rating: null })) };
