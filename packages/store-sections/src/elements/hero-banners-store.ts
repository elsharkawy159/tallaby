import type { SectionInstance } from "../config/schema";
import { getDesign } from "../designs";
import { withHeroBanners } from "./hero-banners";

/**
 * The design catalog's side of the Store banner (`hero-banners.ts`), apart so
 * the pure helpers stay light for client code: a section started from a
 * design of another library category is never the hero.
 */
export function isNotHeroDesign(designId: string): boolean {
  const design = getDesign(designId);
  return Boolean(design && design.category !== "hero");
}

/**
 * The home page sections with the store's Website › Design banners in the
 * hero ("Design always wins", owner 2026-12-02). Same reference when nothing
 * changes (no banners saved, no hero with photos, or already the same).
 */
export function withStoreHeroBanners(sections: readonly SectionInstance[], banners: readonly string[] | null | undefined): readonly SectionInstance[] {
  return withHeroBanners(sections, banners, isNotHeroDesign);
}
