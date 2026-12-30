import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { searchParamsQuery } from "@/lib/products/product-routes.lib";

type Query = Record<string, string | string[] | undefined>;

/**
 * An old store page address that moved: sends it to `/stores/<id>/<path>`,
 * keeping the query (the browser keeps the #hash of a redirect by itself).
 * Navigation only: the target page checks the store against the session.
 */
export async function redirectToStorePage(
  params: Promise<{ storeId: string }>,
  searchParams: Promise<Query> | undefined,
  path: string,
): Promise<never> {
  const { storeId } = await params;
  const query = searchParamsQuery(searchParams ? await searchParams : undefined);
  // The query goes before a `#section`.
  const [page, section] = path.split("#");
  return redirect({ href: `/stores/${encodeURIComponent(storeId)}/${page}${query}${section ? `#${section}` : ""}`, locale: await getLocale() });
}
