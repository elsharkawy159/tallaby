/**
 * Masa's demo store and own content: the gold jewelry pack's shop (El
 * Sayegh). The tree look had a demo of its own (Masa: rings, necklaces,
 * sunglasses and bags on Pexels photos, with ratings); since its niche is
 * gold jewelry and its gallery card already showed the pack, the theme and
 * the niche's edition are now one store, as for Saat, Zahra and Kholkhal.
 * The content is the pack's copy and photos with the kit's derived slots
 * filled (`withKitDerivations`, the same fallbacks `applyEdition` uses); the
 * demo is the pack's catalogue without ratings (a template shows no invented
 * figures). Photos and copy: the pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { GOLD_JEWELRY } from "../editions/packs/jewelry/gold-jewelry";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(GOLD_JEWELRY.copy, GOLD_JEWELRY.photos, GOLD_JEWELRY.demo, KIT_SLOTS);

/** El Sayegh's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...GOLD_JEWELRY.demo, products: GOLD_JEWELRY.demo.products.map((product) => ({ ...product, rating: null })) };
