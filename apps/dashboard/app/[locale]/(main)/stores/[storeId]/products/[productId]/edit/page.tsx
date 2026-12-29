import { Suspense } from "react";
import { EditProductSkeleton } from "./edit-product.skeleton";
import { CrossSellSection } from "./cross-sell.client";
import { listCrossSells } from "./cross-sell.server";
import { BundleSection } from "./bundle.client";
import { loadBundle } from "./bundle.server";
import { QuantityOffersSection } from "./quantity-offers.client";
import { listQuantityOffers } from "./quantity-offers.server";
import { notFound } from "next/navigation";
import { parseStoreOfferSwitches } from "@workspace/lib/stores/offer-switches";
import { getStore } from "@workspace/lib/stores/server";
import { OfferOffNote } from "../../../marketing/tools/offer-off-note";
import { redirect } from "@/i18n/navigation";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { aiConfigured } from "@workspace/ai";
import { getProduct } from "@/actions/products";
import { getAllCategories } from "@/actions/categories";
import { EditProduct } from "./edit-product";
import { buildEditDefaultValues } from "./edit-product.lib";
import { loadProductStorePage, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { loadProductStoreRounding } from "@/lib/products/price-rounding.server";
import { storeRequiresProductWeight } from "@workspace/lib/products/weight/server";
import { loadSellerTaxonomyOptions } from "../../categories-brands/categories-brands.data";
import { loadProductLinkHost } from "../../add/product-link-host.data";
import { loadSellerPricing } from "../../add/seller-pricing.data";
import { loadProductStoreLinks } from "../../_components/product-store-links.data";
import { loadProductViewStats } from "../../_components/product-views.data";
import { loadProductSocialProof } from "../../social-proof/social-proof.data";
import { parseCustomerFields } from "@workspace/lib/products/customer-fields";
import { PAGE_OPTIONS_DEFAULTS } from "@workspace/lib/products/page-options";
import { loadProductCost } from "../../cost/product-cost.data";
import { loadProductDigital } from "../../_digital/digital-files.data";
import type { EditProductStatus } from "./edit-product-actions.client";
import type { CategoryOption } from "../../add/add-product.schema";

export const instant = true;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.editProduct");
  return { title: t("title"), description: t("description") };
}

type EditProductPageProps = {
  params: Promise<{ storeId: string; productId: string }>;
};

export default function EditProductPage({
  params,
}: EditProductPageProps) {
  return (
    <Suspense fallback={<EditProductSkeleton />}>
      <EditProductPageContent params={params} />
    </Suspense>
  );
}

async function EditProductPageContent({
  params,
}: EditProductPageProps) {
  const { storeId, productId } = await params;
  // A mistyped or old link: show the 404 instead of a uuid cast error (500) from the queries below.
  if (!UUID.test(productId)) notFound();
  // The URL store, checked against the session (a foreign or forged one is a 404); a product outside it is a 404 too (F-87c).
  const access = await loadProductStorePage(storeId, "products.manage");
  const { store } = access;
  const sellerId = access.seller.sellerId;
  const [productResult, categoriesRes, pricing, sellerTaxonomy, linkHost, socialProof, priceRounding, weightRequired, cost] =
    await Promise.all([
      getProduct(store.id, productId),
      getAllCategories(),
      // The store owner's pricing settings (a staff member gets the owner's, F-09d).
      loadSellerPricing(access),
      loadSellerTaxonomyOptions(taxonomyScopeOf(access)),
      loadProductLinkHost(sellerId, store.id),
      loadProductSocialProof(sellerId, productId, access.inStore),
      // The store's price rounding rule (F-112b): the form shows the price that will be saved.
      loadProductStoreRounding(access),
      // A shipping rule reads weight (F-150f): the form asks for it.
      storeRequiresProductWeight(sellerId, store.id),
      // What it costs the seller (F-183b), for net profit.
      loadProductCost(sellerId, store.id, productId, access.inStore),
    ]);

  // Only a product that isn't there is a 404. A failed read is the error page, with its Try again.
  if (!productResult.success && productResult.error !== "Product not found") throw new Error("product_not_loaded");
  if (!productResult.data) notFound();

  const product = productResult.data;
  // In Trash (0123, F-35): it is restored from there before it can be edited.
  if ((product as { deletedAt?: string | null }).deletedAt) redirect({ href: `/stores/${encodeURIComponent(store.id)}/settings/trash`, locale: await getLocale() });
  // Product type and files (F-108a): names and sizes only, no download links.
  const digital = await loadProductDigital(sellerId, productId, access.inStore);
  const categories = (categoriesRes.data || []) as CategoryOption[];
  const sellerPricing = { ...pricing, priceRounding };
  const defaultValues = {
    ...buildEditDefaultValues(product as Parameters<typeof buildEditDefaultValues>[0], sellerPricing),
    cost,
    showLiveViews: socialProof.showLiveViews,
    trackStock: socialProof.trackStock,
    showLowStockBadge: socialProof.showLowStockBadge,
    lowStockThreshold: socialProof.lowStockThreshold,
    minOrderQuantity: socialProof.minOrderQuantity,
    preorderEnabled: socialProof.preorderEnabled ?? false,
    preorderShipsAt: socialProof.preorderShipsAt ?? null,
    preorderShipsInDays: socialProof.preorderShipsInDays ?? null,
    hideWhenOutOfStock: socialProof.hideWhenOutOfStock ?? false,
    videos: socialProof.videos ?? [],
    pageOptions: socialProof.pageOptions ?? PAGE_OPTIONS_DEFAULTS,
    directCheckout: socialProof.directCheckout ?? false,
    hideFromListings: socialProof.hideFromListings ?? false,
    sellerReviews: socialProof.reviews,
    customerFields: parseCustomerFields((product as { customerFields?: unknown }).customerFields),
    productType: digital.productType,
    digitalFiles: digital.files,
  };

  // Not awaited: the views stat streams into the header (F-15b); never rejects.
  const viewStats = loadProductViewStats(store.id, [productId]);
  const slug = defaultValues.localized?.en?.slug?.trim() || null;
  const storeLinks = await loadProductStoreLinks([{ id: productId, slug }], store.id);

  const [crossSells, quantityOffers, bundle, storeRow] = await Promise.all([
    listCrossSells(store.id, productId),
    listQuantityOffers(store.id, productId),
    loadBundle(store.id, productId),
    getStore(sellerId, store.id),
  ]);

  return (
    <EditProduct
      productId={productId}
      status={(product.status ?? "draft") as EditProductStatus}
      previewUrl={storeLinks.get(productId) ?? null}
      defaultValues={defaultValues}
      categories={categories}
      sellerPricing={sellerPricing}
      weightRequired={weightRequired}
      sellerTaxonomy={sellerTaxonomy}
      linkHost={linkHost}
      aiEnabled={aiConfigured()}
      viewStats={viewStats}
    >
      <BundleSection productId={productId} initial={bundle} />
      {quantityOffers.length > 0 && !parseStoreOfferSwitches(storeRow?.settings).quantityOffers && <OfferOffNote storeId={store.id} tool="quantityOffers" />}
      <QuantityOffersSection productId={productId} initial={quantityOffers} />
      <CrossSellSection productId={productId} initial={crossSells} />
    </EditProduct>
  );
}
