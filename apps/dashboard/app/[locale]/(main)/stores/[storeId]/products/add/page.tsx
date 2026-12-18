import { Suspense } from "react";
import { AddProductSkeleton } from "./add-product.skeleton";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { aiConfigured } from "@workspace/ai";
import AddProduct from "./add-product";
import { getAllCategories } from "@/actions/categories";
import { loadProductStorePage, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { loadSellerTaxonomyOptions } from "../categories-brands/categories-brands.data";
import { loadProductLinkHost } from "./product-link-host.data";
import { loadSellerPricing } from "./seller-pricing.data";
import { loadProductStoreRounding } from "@/lib/products/price-rounding.server";
import { storeRequiresProductWeight } from "@workspace/lib/products/weight/server";
import type { CategoryOption } from "./add-product.schema";

export const instant = true;

// Main page component
export default function AddProductPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <Suspense fallback={<AddProductSkeleton />}>
      <AddProductPageContent params={params} />
    </Suspense>
  );
}

async function AddProductPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  // The URL store, checked against the session (F-87c); the form saves into it.
  const access = await loadProductStorePage((await params).storeId, "products.manage");
  const { seller } = access;
  const [categories, sellerPricing, sellerTaxonomy, linkHost, priceRounding, weightRequired] = await Promise.all([
    getAllCategories(),
    loadSellerPricing(access),
    loadSellerTaxonomyOptions(taxonomyScopeOf(access)),
    loadProductLinkHost(seller.sellerId, access.store.id),
    // The store's price rounding rule (F-112b): the form shows the price that will be saved.
    loadProductStoreRounding(access),
    // A shipping rule reads weight (F-150f): the form asks for it.
    storeRequiresProductWeight(seller.sellerId, access.store.id),
  ]);

  return (
    <AddProduct
      categories={(categories.data || []) as CategoryOption[]}
      sellerTaxonomy={sellerTaxonomy}
      linkHost={linkHost}
      aiEnabled={aiConfigured()}
      sellerPricing={{ ...sellerPricing, priceRounding }}
      weightRequired={weightRequired}
    />
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.addProduct");
  return { title: t("title"), description: t("description") };
}
