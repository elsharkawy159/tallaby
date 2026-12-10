import { cacheLife, cacheTag } from "next/cache";
import { sellerTags } from "@workspace/cache";
import { chunkEntries, serializeUrlset } from "@/lib/sitemap/sitemap.lib";
import { getStoreSitemapDataset, storeCrawlFileResponse, type StoreCrawlFile } from "@/lib/sitemap/store-sitemap.server";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";

// Rendered on a store's first request and kept (ISR); see lib/static-params.lib.ts.
export async function generateStaticParams() {
  return [{ subdomain: PLACEHOLDER_PARAM, file: "1.xml" }];
}

/** One part of a store's sitemap (0-based), kept like sitemap.xml (sitemap-index/route.ts). */
async function storeSitemapPart(subdomain: string, index: number): Promise<StoreCrawlFile> {
  "use cache";
  cacheLife("hours");
  cacheTag("sellers", sellerTags.subdomain(subdomain));
  const dataset = await getStoreSitemapDataset(subdomain);
  if (!dataset) return null;
  const chunks = chunkEntries(dataset.entries);
  if (chunks.length === 1 || index >= chunks.length) return null;
  return { body: serializeUrlset(chunks[index]!) };
}

/** {store host}/sitemaps/1.xml …, only once a store outgrows one sitemap file. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; subdomain: string; file: string }> },
) {
  const { subdomain, file } = await params;
  const match = /^([1-9]\d*)\.xml$/.exec(file);
  if (!match || isPlaceholderParam(subdomain)) return new Response("Not found", { status: 404 });
  return storeCrawlFileResponse(await storeSitemapPart(subdomain, Number(match[1]) - 1), "application/xml; charset=utf-8");
}
