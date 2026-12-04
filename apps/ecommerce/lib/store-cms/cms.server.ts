import { cacheProfiles, createCachedQuery, storeTags } from "@workspace/cache";
import {
  getPublicCmsCollection,
  getPublicCmsItem,
  listPublicBlogCategories,
  listPublicBlogTags,
  listPublicCmsItems,
  resolvePublicContent,
} from "@workspace/lib/cms/server";

/**
 * Public blog posts and CMS items of a store host (PLAN.md P4-16, P4-11).
 * Only published items whose date is due ever reach these functions (the lib
 * filters in SQL), so drafts and scheduled posts are never cached. Keys and
 * tags carry the seller id and the store id; saving, publishing or deleting
 * in the dashboard purges `storeTags.cms` for that store only. A scheduled
 * post appears when its date passes and the listing TTL (15 min) expires.
 */

export const BLOG_PAGE_SIZE = 9;

export const getCachedBlogPage = createCachedQuery({
  name: "storefront:blog-page:v2",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _page: number, _tag: string | null, _category: string | null) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string, page: number, tag: string | null, category: string | null) =>
    listPublicCmsItems(storeId, "blog", { limit: BLOG_PAGE_SIZE, offset: (page - 1) * BLOG_PAGE_SIZE, tag, category }),
});

/**
 * The store has no published post, so its menus drop their Blog link (owner,
 * 2026-12-04). The same cached read as /blog's first page; a failed read keeps
 * the link.
 */
export async function storeBlogIsEmpty(sellerId: string, storeId: string): Promise<boolean> {
  try {
    return (await getCachedBlogPage(sellerId, storeId, 1, null, null)).total === 0;
  } catch (error) {
    console.error("[storefront] blog check failed", (error as Error)?.message);
    return false;
  }
}

/** Blog categories that have a published post, in the seller's order (owner, 2026-11-27). */
export const getCachedBlogCategories = createCachedQuery({
  name: "storefront:blog-categories:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string) => listPublicBlogCategories(storeId),
});

export const getCachedBlogTags = createCachedQuery({
  name: "storefront:blog-tags:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string) => listPublicBlogTags(storeId),
});

export const getCachedCmsItem = createCachedQuery({
  name: "storefront:cms-item:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _collection: string, _slug: string) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string, collection: string, slug: string) => getPublicCmsItem(storeId, collection, slug),
});

export const getCachedCmsCollection = createCachedQuery({
  name: "storefront:cms-collection:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _collection: string) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string, collection: string) => getPublicCmsCollection(storeId, collection),
});

export const getCachedSectionContent = createCachedQuery({
  name: "storefront:cms-sections:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _queries: Record<string, { collection: string; limit: number; slug?: string | null }>) => [storeTags.cms(sellerId, storeId)],
  query: (_sellerId: string, storeId: string, queries: Record<string, { collection: string; limit: number; slug?: string | null }>) =>
    resolvePublicContent(storeId, queries),
});
