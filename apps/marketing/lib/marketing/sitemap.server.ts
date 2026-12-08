import { changelogLastModified } from "@/lib/changelog/changelog.lib";
import { getChangelogEntries } from "@/lib/changelog/changelog.server";
import { routing } from "@/i18n/routing";
import { BLOG_POSTS } from "@/lib/marketing/blog.data";
import { contentPagePaths } from "@/lib/marketing/content-routes.lib";
import { type MarketingSitemapEntry, sitemapEntries } from "@/lib/marketing/seo.lib";
import { pageLastModified, STATIC_PAGE_LASTMOD } from "@/lib/marketing/sitemap.lib";
import { directorySitemapEntries } from "@/lib/marketing/store-directory.lib";
import { getDirectoryStores } from "@/lib/marketing/stores.server";

const STATIC_PATHS = Object.keys(STATIC_PAGE_LASTMOD);

/**
 * The entries of tallaby.com's /sitemap.xml (app/sitemap.xml/route.ts): pages,
 * blog posts, the changelog and the /stores directory pages, all on tallaby.com (the themes
 * are in themes.tallaby.com's own sitemap). Store addresses are not listed (a sitemap may list only
 * its own host): stores are found through their own sitemaps and the /stores
 * links. Blog articles are published in both locales. Pages carry the dates in sitemap.lib.ts.
 */
export async function getMarketingSitemapEntries(): Promise<MarketingSitemapEntry[]> {
  const stores = await getDirectoryStores();
  // Every entry exists in both languages (changelog.test.ts); the Arabic files give the dates.
  const changelog = getChangelogEntries(routing.defaultLocale);

  return [
    ...STATIC_PATHS.flatMap((path) => sitemapEntries(path, undefined, pageLastModified(path))),
    ...contentPagePaths().flatMap((path) => sitemapEntries(path, undefined, pageLastModified(path))),
    ...BLOG_POSTS.flatMap(({ id, date, updatedAt }) => sitemapEntries(`/blog/${id}`, undefined, updatedAt ?? date)),
    ...(changelog.length ? sitemapEntries("/changelog", undefined, changelogLastModified(changelog)) : []),
    ...changelog.flatMap(({ slug, date }) => sitemapEntries(`/changelog/${slug}`, undefined, date)),
    ...directorySitemapEntries(stores),
  ];
}
