import { parseSouqQuery } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqListing, getSouqStores } from "@workspace/lib/souq/server";
import { buildSouqSitemapEntries, serializeSouqSitemap } from "@/lib/souq/souq-crawl.lib";

// The catalog reads behind it are cached for 300 s (`souq:catalog`); the file itself for an hour.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

/**
 * souq.tallaby.com/sitemap.xml (F-118g): home, deals, the non-thin category
 * pages and the stores, in Arabic and English. Reached only through the
 * rewrite in lib/souq-routing.ts (the folder can't be named `sitemap.xml`, a
 * metadata route; see STORE_CRAWL_ROUTES).
 */
export async function GET() {
  const newestFirst = { ...parseSouqQuery({}), sort: "newest" as const };
  const [tree, stores, newest, newestDeals] = await Promise.all([
    getSouqCategoryTree(),
    getSouqStores(),
    getSouqListing(newestFirst, {}, "ar"),
    getSouqListing(newestFirst, { dealsOnly: true }, "ar"),
  ]);
  const body = serializeSouqSitemap(
    buildSouqSitemapEntries({
      tree,
      stores,
      newestProductAt: isoOrNull(newest.items[0]?.createdAt),
      newestDealAt: isoOrNull(newestDeals.items[0]?.createdAt),
      hasDeals: newestDeals.total > 0,
    }),
  );
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}

function isoOrNull(value: string | undefined): string | null {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}
