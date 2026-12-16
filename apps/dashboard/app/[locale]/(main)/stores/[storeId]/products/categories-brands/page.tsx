import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { loadProductStorePage } from "@/lib/products/product-store.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** The old combined page; categories and brands now have their own pages. */
export default async function CategoriesBrandsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { store } = await loadProductStorePage((await params).storeId, "products.manage");
  redirect({ href: storeProductsHref(store.id, "/categories"), locale: await getLocale() });
}
