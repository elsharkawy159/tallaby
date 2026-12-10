import { cacheLife, cacheTag } from "next/cache";
import { sellerTags } from "@workspace/cache";
import { chunkEntries, latestModified, serializeSitemapIndex, serializeUrlset } from "@/lib/sitemap/sitemap.lib";
import {
  getStoreSitemapDataset,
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
 * The file for one store. Same window as the marketplace sitemap (an hour);
 * store settings, catalog and publish changes also purge it through the tags
 * of the cached reads inside, which "use cache" collects.
 */
async function storeSitemapFile(subdomain: string): Promise<StoreCrawlFile> {
  "use cache";
  cacheLife("hours");
  cacheTag("sellers", sellerTags.subdomain(subdomain));
  const dataset = await getStoreSitemapDataset(subdomain);
  if (!dataset) return renamedStoreFileTarget(subdomain, "/sitemap.xml");

  const chunks = chunkEntries(dataset.entries);
  return {
    body:
      chunks.length === 1
        ? serializeUrlset(chunks[0]!)
        : serializeSitemapIndex(
            chunks.map((chunk, i) => ({
              url: `${dataset.baseUrl}/sitemaps/${i + 1}.xml`,
              lastModified: latestModified(chunk),
            })),
          ),
  };
}

/**
 * {store host}/sitemap.xml (P5-04): home, published builder pages, the catalog
 * and its categories, products, blog and CMS items on the store's canonical host. An empty <urlset> for a
 * store kept out of search (no products, indexing off). Reached only through
 * the proxy.ts rewrite on a store host.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; subdomain: string }> },
) {
  const { subdomain } = await params;
  if (isPlaceholderParam(subdomain)) return new Response("Not found", { status: 404 });
  return storeCrawlFileResponse(await storeSitemapFile(subdomain), "application/xml; charset=utf-8");
}
