/**
 * Madar's demo store and its own content (`sports-luxe` with no niche pack):
 * the sportswear pack's shop (Tamreen), one source for the template and its
 * edition, as the tree look had it. Its photos and copy are the pack's
 * (`editions/packs/fashion/sportswear.ts`, checked there).
 * No React here.
 */
import { SPORTSWEAR } from "../editions/packs/fashion/sportswear";
import type { LookDefaults } from "../editions/types";

export const CONTENT: LookDefaults = {
  ...SPORTSWEAR.copy,
  photos: {
    hero: SPORTSWEAR.photos.hero,
    story: SPORTSWEAR.photos.story,
    banner: SPORTSWEAR.photos.banner,
    ...(SPORTSWEAR.photos.features && { features: SPORTSWEAR.photos.features }),
    ...(SPORTSWEAR.photos.custom && { custom: SPORTSWEAR.photos.custom }),
  },
};

export const DEMO = SPORTSWEAR.demo;
