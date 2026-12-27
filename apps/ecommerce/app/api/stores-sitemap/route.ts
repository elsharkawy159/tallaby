import { connection } from "next/server";
import { isSwitchOn } from "@/lib/platform-switches.server";
import { serializeStoresIndex } from "@/lib/sitemap/stores-index.lib";
import { getIndexedStores } from "@/lib/sitemap/stores-index.server";

/**
 * `stores.mytallaby.com/sitemap.xml` (proxy.ts, lib/sitemap/stores-index.lib.ts):
 * the sitemap of every store Google should visit. A failed read answers 500,
 * never an empty list, which would tell Google there are no stores.
 */
export async function GET() {
  await connection();
  const stores = await getIndexedStores(await isSwitchOn("stores_catalog_split"));
  return new Response(serializeStoresIndex(stores), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=900" },
  });
}
