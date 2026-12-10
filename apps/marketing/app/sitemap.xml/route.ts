import { cacheLife } from "next/cache";
import { getMarketingSitemapEntries } from "@/lib/marketing/sitemap.server";
import { serializeMarketingSitemap } from "@/lib/marketing/sitemap.lib";

/**
 * tallaby.com's /sitemap.xml. A route handler instead of `app/sitemap.ts`
 * because Next's metadata route can't add the `<?xml-stylesheet?>` instruction
 * that lets a person opening it in a browser see a readable page
 * (app/sitemap.xsl). Same entries and XML as the metadata route wrote.
 *
 * Static: prerendered from a cached read and rebuilt every 15 minutes
 * (`quarterHour`, as the store directory it lists), so new stores and a
 * comparison whose facts pass MAX_FACT_AGE_DAYS (compare.lib.ts) reach it
 * without a deploy.
 */
async function sitemapXml(): Promise<string> {
  "use cache";
  cacheLife("quarterHour");
  return serializeMarketingSitemap(await getMarketingSitemapEntries());
}

export async function GET() {
  return new Response(await sitemapXml(), {
    headers: {
      "Content-Type": "application/xml",
      // The header Next's sitemap metadata route sent.
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
