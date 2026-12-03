import { routing } from "@/i18n/routing";
import { BLOG_POSTS } from "@/lib/marketing/blog.data";
import { contentPagePaths } from "@/lib/marketing/content-routes.lib";
import { type MarketingSitemapEntry, sitemapEntries } from "@/lib/marketing/seo.lib";
import { pageLastModified, STATIC_PAGE_LASTMOD } from "@/lib/marketing/sitemap.lib";
import { directorySitemapEntries } from "@/lib/marketing/store-directory.lib";
import { getDirectoryStores } from "@/lib/marketing/stores.server";
import { getTemplateGallery } from "@/lib/marketing/templates.server";

const STATIC_PATHS = Object.keys(STATIC_PAGE_LASTMOD);

/**
 * The entries of tallaby.com's /sitemap.xml (app/sitemap.xml/route.ts): pages,
 * templates (from the gallery), blog posts and the /stores directory pages,
 * all on tallaby.com. Store addresses are not listed (a sitemap may list only
 * its own host): stores are found through their own sitemaps and the /stores
 * links. Blog articles are published in both locales. Pages carry the dates in sitemap.lib.ts;
 * templates have no change date in the code catalog, so they carry none.
 */
export async function getMarketingSitemapEntries(): Promise<MarketingSitemapEntry[]> {
  const [gallery, stores] = await Promise.all([
    getTemplateGallery(routing.defaultLocale),
    getDirectoryStores(),
  ]);

  return [
    ...STATIC_PATHS.flatMap((path) => sitemapEntries(path, undefined, pageLastModified(path))),
    ...contentPagePaths().flatMap((path) => sitemapEntries(path, undefined, pageLastModified(path))),
    ...gallery.flatMap((t) => sitemapEntries(`/templates/${t.id}`)),
    ...BLOG_POSTS.flatMap(({ id, date, updatedAt }) => sitemapEntries(`/blog/${id}`, undefined, updatedAt ?? date)),
    ...directorySitemapEntries(stores),
  ];
}
