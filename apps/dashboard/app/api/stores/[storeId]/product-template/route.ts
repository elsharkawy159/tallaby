import { type NextRequest, NextResponse } from "next/server";
import { loadSellerTaxonomyOptions } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/categories-brands.data";
import { storeOptionLabel } from "@/app/[locale]/(main)/stores/[storeId]/products/add/category-search.lib";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireProductStore, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { buildProductTemplate } from "@/lib/products/product-template.server";

/** "Download Template": the Excel file with this store's own categories in its list. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  try {
    const store = await requireProductStore(storeId, { read: true, staff: "products.manage" });
    const locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "ar";
    const { categories } = await loadSellerTaxonomyOptions(taxonomyScopeOf(store), { brands: false });
    const file = await buildProductTemplate(locale, categories.map((category) => storeOptionLabel(category, locale)));
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="tallaby-products-template.xlsx"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (isAccessError(error)) return new NextResponse(null, { status: 404 });
    throw error;
  }
}
