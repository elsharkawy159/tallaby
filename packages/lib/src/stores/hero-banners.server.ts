import { invalidateStorefront, type CacheInvalidation } from "@workspace/cache/invalidate";
import { and, asc, db, desc, eq, isNull, ne, sql, storePages, stores } from "@workspace/db";
import { sectionInstanceSchema, type SectionInstance } from "@workspace/store-sections";
import { findHeroBanners, heroBannerSrcs, isHeroBannerVideo, type HeroBanners } from "@workspace/store-sections/hero-banners";
import { isNotHeroDesign } from "@workspace/store-sections/render";
import { parseStoreHeroBanners, storeHeroBannersSchema, type StoreHeroBanners } from "./hero-banners.dto";

/**
 * Website › Design › Store banner on the server ("Design always wins", owner
 * 2026-12-02), shared by the dashboard action and the store agent's brand
 * skill (F-142l). The list is `stores.settings.heroBanners` (other keys kept)
 * and the first https photo banner is also `stores.banner_url`, in one write.
 * The storefront home hero shows it at once (no Publish), so the caller
 * applies the returned invalidation. Scoped by seller + store (rule 5);
 * archived and suspended stores are read-only. Server only.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type SetHeroBannersError = "invalid_input" | "not_found" | "store_read_only";
export type SetHeroBannersResult =
  | { success: true; data: { banners: StoreHeroBanners; invalidation: CacheInvalidation } }
  | { success: false; error: SetHeroBannersError };

export async function setStoreHeroBanners(sellerId: string, storeId: string, srcs: unknown, q: Queryable = db): Promise<SetHeroBannersResult> {
  const parsed = storeHeroBannersSchema.safeParse(srcs);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const banners = parsed.data;
  // `banner_url` is an image everywhere it shows (marketplace, fallback hero): never a video banner.
  const first = banners.find((banner) => !isHeroBannerVideo(banner));

  const own = and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt));
  const updated = await q
    .update(stores)
    .set({
      settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || jsonb_build_object('heroBanners', ${JSON.stringify(banners)}::jsonb)`,
      // The first banner is also the store's banner (marketplace and fallback hero), https only as before.
      ...(first?.startsWith("https://") && { bannerUrl: first }),
      updatedAt: sql`now()`,
    })
    .where(and(own, eq(stores.status, "active")))
    .returning({ subdomain: stores.subdomain });
  if (!updated[0]) {
    const [exists] = await q.select({ id: stores.id }).from(stores).where(own).limit(1);
    return { success: false, error: exists ? "store_read_only" : "not_found" };
  }
  return { success: true, data: { banners, invalidation: invalidateStorefront([updated[0].subdomain]) } };
}

export type StoreHeroBannerSlots = {
  /** `carousel`: the list grows and shrinks (one slide per banner). `fixed`: the hero's own photo count, replace only. */
  kind: HeroBanners["kind"];
  /** The banners as Website › Design shows them: the saved list shaped to this hero, else the hero's own photos. */
  banners: string[];
};

/**
 * The store's banner list as Website › Design shows it, read from the home
 * page DRAFT (the same page the design page edits). Null when the store isn't
 * the seller's or the home page has no hero with photos (then the design page
 * shows no banner list either).
 */
export async function getStoreHeroBannerSlots(sellerId: string, storeId: string, q: Queryable = db): Promise<StoreHeroBannerSlots | null> {
  const [row] = await q
    .select({ settings: stores.settings, draftContent: storePages.draftContent })
    .from(storePages)
    .innerJoin(stores, eq(stores.id, storePages.storeId))
    // Never the product page: a store with no home page falls back to its first content page.
    .where(and(eq(storePages.storeId, storeId), eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt), ne(storePages.kind, "product")))
    .orderBy(desc(storePages.isHome), asc(storePages.orderIndex))
    .limit(1);
  if (!row) return null;
  const sections = ((row.draftContent as { sections?: unknown[] } | null)?.sections ?? [])
    .map((section) => sectionInstanceSchema.safeParse(section))
    .flatMap((result) => (result.success ? [result.data as SectionInstance] : []));
  const hero = findHeroBanners(sections, isNotHeroDesign);
  if (!hero) return null;
  return { kind: hero.kind, banners: heroBannerSrcs(hero, parseStoreHeroBanners(row.settings) ?? hero.srcs) };
}
