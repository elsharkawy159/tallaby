/**
 * Ghorza's demo store and own content: the mens-shoes pack's shop (Qaleb), as
 * the tree look had it, so the template and the niche's edition stay one
 * store. The content is the pack's copy and photos with the kit's derived
 * slots filled (`withKitDerivations`, the same fallbacks `applyEdition` uses);
 * the demo is the pack's catalogue without ratings (a template shows no
 * invented figures). Photos and copy: the pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { MENS_SHOES } from "../editions/packs/shoes-bags/mens-shoes";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(MENS_SHOES.copy, MENS_SHOES.photos, MENS_SHOES.demo, KIT_SLOTS);

/** Qaleb's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...MENS_SHOES.demo, products: MENS_SHOES.demo.products.map((product) => ({ ...product, rating: null })) };
