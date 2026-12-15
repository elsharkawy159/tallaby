/**
 * Matbakh's demo store and own content: the cookware pack's shop (Hella).
 * The tree template had a demo of its own (Matbakh Shop, on Pexels photos,
 * with ratings, a budget shelf and the week's offers); since its niche is
 * cookware and its gallery card already showed the pack, the theme and the
 * niche's edition are now one store. The content is the pack's copy and
 * photos with the kit's derived slots filled (`withKitDerivations`, the same
 * fallbacks `applyEdition` uses); the demo is the pack's catalogue without
 * ratings (a template shows no invented figures). The pack's open-box steps
 * (a call before delivery, paying nothing for a broken piece) are services a
 * store chooses to offer, so no section reads them. Photos and copy: the
 * pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { COOKWARE } from "../editions/packs/kitchen/cookware";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(COOKWARE.copy, COOKWARE.photos, COOKWARE.demo, KIT_SLOTS);

/** Hella's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...COOKWARE.demo, products: COOKWARE.demo.products.map((product) => ({ ...product, rating: null })) };
