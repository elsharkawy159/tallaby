import { Suspense } from "react";
import { EditProductSkeleton } from "./edit-product.skeleton";
import { CrossSellSection } from "./cross-sell.client";
import { listCrossSells } from "./cross-sell.server";
import { BundleSection } from "./bundle.client";
import { loadBundle } from "./bundle.server";
import { QuantityOffersSection } from "./quantity-offers.client";
import { listQuantityOffers } from "./quantity-offers.server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { aiConfigured } from "@workspace/ai";
import { getProduct } from "@/actions/products";
import { getAllCategories } from "@/actions/categories";
import { EditProduct } from "./edit-product";
import { buildEditDefaultValues } from "./edit-product.lib";
import { getSellerProfile } from "@/lib/sellers/seller-profile.server";
import { getBillingState } from "@workspace/lib/billing/server";
import { DEFAULT_COMMISSION_RATE } from "@/lib/utils/product-pricing.lib";
import { loadProductStorePage, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { loadProductStoreRounding } from "@/lib/products/price-rounding.server";
import { loadSellerTaxonomyOptions } from "../../categories-brands/categories-brands.data";
import { loadProductLinkHost } from "../../add/product-link-host.data";
import { loadProductStoreLinks } from "../../_components/product-store-links.data";
import { loadProductViewStats } from "../../_components/product-views.data";
import { loadProductSocialProof } from "../../social-proof/social-proof.data";
import { parseCustomerFields } from "@workspace/lib/products/customer-fields";
import { PAGE_OPTIONS_DEFAULTS } from "@workspace/lib/products/page-options";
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
  const access = await loadProductStorePage(storeId);
  const { store } = access;
  const sellerId = access.seller.sellerId;
  const [productResult, categoriesRes, sellerProfile, sellerTaxonomy, linkHost, socialProof, billing, priceRounding] =
    await Promise.all([
      getProduct(store.id, productId),
      getAllCategories(),
      getSellerProfile(),
      loadSellerTaxonomyOptions(taxonomyScopeOf(access)),
      loadProductLinkHost(sellerId),
      loadProductSocialProof(sellerId, productId, access.inStore),
      getBillingState(),
      // The store's price rounding rule (F-112b): the form shows the price that will be saved.
      loadProductStoreRounding(access),
    ]);

  if (!productResult.success || !productResult.data) {
    notFound();
  }

  const product = productResult.data;
  // In Trash (0123, F-35): it is restored from there before it can be edited.
  if ((product as { deletedAt?: string | null }).deletedAt) redirect({ href: `/stores/${encodeURIComponent(store.id)}/settings/trash`, locale: await getLocale() });
  // Product type and files (F-108a): names and sizes only, no download links.
  const digital = await loadProductDigital(sellerId, productId, access.inStore);
  const categories = (categoriesRes.data || []) as CategoryOption[];
  const seller = sellerProfile.success ? sellerProfile.data : null;
  const sellerPricing = {
    commissionRate: seller?.commissionRate ?? DEFAULT_COMMISSION_RATE,
    isCommissionExempt: seller?.isCommissionExempt ?? false,
    sellerFreeDelivery: seller?.freeDelivery ?? false,
    feeTrialStartedAt: seller?.feeTrialStartedAt ?? null,
    feeTrialEndsAt: seller?.feeTrialEndsAt ?? null,
    feeBilling: { usdLive: billing.usdLive, marketRate: billing.marketRate },
    plan: seller?.plan ?? null,
    planExpiresAt: seller?.planExpiresAt ?? null,
    planGraceUntil: seller?.planGraceUntil ?? null,
    priceRounding,
  };
  const defaultValues = {
    ...buildEditDefaultValues(product as Parameters<typeof buildEditDefaultValues>[0], sellerPricing),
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

  const [crossSells, quantityOffers, bundle] = await Promise.all([
    listCrossSells(store.id, productId),
    listQuantityOffers(store.id, productId),
    loadBundle(store.id, productId),
  ]);

  return (
    <EditProduct
      productId={productId}
      status={(product.status ?? "draft") as EditProductStatus}
      previewUrl={storeLinks.get(productId) ?? null}
      defaultValues={defaultValues}
      categories={categories}
      sellerPricing={sellerPricing}
      sellerTaxonomy={sellerTaxonomy}
      linkHost={linkHost}
      aiEnabled={aiConfigured()}
      viewStats={viewStats}
    >
      <BundleSection productId={productId} initial={bundle} />
      <QuantityOffersSection productId={productId} initial={quantityOffers} />
      <CrossSellSection productId={productId} initial={crossSells} />
    </EditProduct>
  );
}
