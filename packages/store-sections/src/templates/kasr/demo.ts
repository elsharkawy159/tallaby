/**
 * Kasr's demo store and own content: the womens-shoes pack's shop (Hanem), as
 * the tree look had it, so the template and the niche's edition stay one
 * store. The content is the pack's copy and photos with the kit's derived
 * slots filled (`withKitDerivations`, the same fallbacks `applyEdition` uses);
 * the demo is the pack's catalogue without ratings (a template shows no
 * invented figures). Photos and copy: the pack's header. No React here.
 */
import { withKitDerivations } from "../editions/industry";
import { KIT_SLOTS } from "../editions/kit";
import { WOMENS_SHOES } from "../editions/packs/shoes-bags/womens-shoes";
import type { LookDefaults } from "../editions/types";

const kit = withKitDerivations(WOMENS_SHOES.copy, WOMENS_SHOES.photos, WOMENS_SHOES.demo, KIT_SLOTS);

/** Hanem's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = { ...kit.copy, photos: kit.photos };

const products = WOMENS_SHOES.demo.products.map((product) => ({ ...product, rating: null }));
const best = products.reduce((top, product) => ((product.sold90 ?? 0) > (top.sold90 ?? 0) ? product : top));

/**
 * No ratings: a template shows no invented figures. The most ordered pair
 * (the black ballerinas) leads the list, so the newest product is also one
 * the home's best-sellers grid shows.
 */
export const DEMO = { ...WOMENS_SHOES.demo, products: [best, ...products.filter((product) => product !== best)] };
