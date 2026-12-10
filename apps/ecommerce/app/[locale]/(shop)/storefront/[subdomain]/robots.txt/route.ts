import { cacheLife, cacheTag } from "next/cache";
import { sellerTags } from "@workspace/cache";
import { serializeRobots, storeRobots } from "@/lib/sitemap/robots.lib";
import {
  getStoreCrawlInfo,
  renamedStoreFileTarget,
  storeCrawlFileResponse,
  type StoreCrawlFile,
} from "@/lib/sitemap/store-sitemap.server";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";

// Rendered on a store's first request and kept (ISR); see lib/static-params.lib.ts.
export async function generateStaticParams() {
  return [{ subdomain: PLACEHOLDER_PARAM }];
}

/**
 * The file for one store, kept for an hour and purged with the store's tags:
 * its profile (rename, indexing) explicitly, and the catalog tags of the
 * cached reads inside, which "use cache" collects.
 */
async function storeRobotsFile(subdomain: string): Promise<StoreCrawlFile> {
  "use cache";
  cacheLife("hours");
  cacheTag("sellers", sellerTags.subdomain(subdomain));
  const info = await getStoreCrawlInfo(subdomain);
  if (!info) return renamedStoreFileTarget(subdomain, "/robots.txt");
  return { body: serializeRobots(storeRobots(info.baseUrl, { indexable: info.indexable, defaultLocale: info.store.defaultLocale })) };
}

/**
 * {store host}/robots.txt (P5-04), reached only through the proxy.ts rewrite
 * on a store host; /storefront/* paths 404 on tallaby.com.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; subdomain: string }> },
) {
  const { subdomain } = await params;
  if (isPlaceholderParam(subdomain)) return new Response("Not found", { status: 404 });
  return storeCrawlFileResponse(await storeRobotsFile(subdomain), "text/plain; charset=utf-8");
}
