import { z } from "zod";
import { MAX_HERO_BANNERS } from "@workspace/store-sections/hero-banners";

/**
 * Website › Design › Store banner ("Design always wins", owner 2026-12-02).
 * Saved in `stores.settings.heroBanners` (other keys kept; no migration).
 * When set, the storefront home hero (live site and verified builder preview)
 * and the website editor show these photos over the hero's own
 * (`withHeroBanners` in `@workspace/store-sections/hero-banners`). Missing,
 * empty or invalid = not set: the hero keeps its own photos. Pure and safe on
 * the client.
 */

/**
 * One banner: an https URL (an upload, or a template's own photo), or a
 * root-relative path on the store's host (a few template photos are). No
 * spaces, quotes, angle brackets or backslashes; never `//host`, `/\host` or another scheme.
 */
const HERO_BANNER_RE = /^(?:https:\/\/[^\s"'<>\\]+|\/(?![/\\])[^\s"'<>\\]*)$/i;

export const heroBannerSchema = z.string().trim().min(1).max(2048).regex(HERO_BANNER_RE);

/** The saved list: 1–MAX_HERO_BANNERS banners, in hero order. */
export const storeHeroBannersSchema = z.array(heroBannerSchema).min(1).max(MAX_HERO_BANNERS);

export type StoreHeroBanners = z.output<typeof storeHeroBannersSchema>;

/** The store's saved banners from `stores.settings`, or null when not set (or old or broken). */
export function parseStoreHeroBanners(settings: unknown): StoreHeroBanners | null {
  const raw = (settings as { heroBanners?: unknown } | null | undefined)?.heroBanners;
  const parsed = storeHeroBannersSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
