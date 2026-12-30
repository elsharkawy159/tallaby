import { Suspense } from "react";
import { SettingsTabSkeleton } from "./settings.skeleton";
import { notFound } from "next/navigation";
import { parseStoreCurrency } from "@workspace/lib";
import { STORE_CATALOG_MAX_PRODUCTS, parseStoreSeo, readStoreSocialLinks } from "@workspace/lib/stores";
import { getStoreCatalog } from "@workspace/lib/stores/server";
import { industryOfCategory, nicheForIndustry, parseStoreNiche } from "@workspace/lib/stores/niche";
import { getLocale } from "next-intl/server";
import { storeHostname } from "@workspace/lib/storefront";
import { readStoreAddress } from "@workspace/lib/stores/address";
import { countryOptions } from "@workspace/lib/stores/address-text";
import { findCustomDomainForSubdomain } from "@/lib/stores/store-link.server";
import { STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { nicheChoices } from "@/lib/stores/niche-choices.lib";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { getSellerProfile } from "@/lib/sellers/seller-profile.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { ClearStoreCacheCard } from "./store-cache.client";
import { DeleteStoreCard } from "./delete-store.client";
import { StoreGeneralForm } from "./store-general.client";
import { loadCatalogProducts } from "./catalog.data";
import { formLanguages, toAddressFormValues, type StoreGeneralFormValues } from "./store-settings.dto";
import { getStorefrontUiStatus } from "@workspace/lib/i18n/storefront-ui/server";
import { toSocialRows } from "../website/social/social.dto";
import { parseShopFiltersSetting } from "@workspace/lib/stores/shop-filters";
import { parseShowSku } from "@workspace/lib/stores/show-sku";
import { SettingsHeader } from "./settings-header";
import { OldSettingsLinks } from "./old-settings-links.client";

export const instant = true;

export default function StoreGeneralSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="general" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreGeneralSettingsPageContent params={params} />
        <OldSettingsLinks />
      </Suspense>
    </>
  );
}

async function StoreGeneralSettingsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store, actor } = await loadStoreSettingsPage(storeId, "store.settings");
  const owner = actor.kind === "owner";
  const [catalog, catalogProducts, locale, customDomain, ownStores, profile] = await Promise.all([
    getStoreCatalog(store.sellerId, store.id),
    loadCatalogProducts(store.sellerId, store.id),
    getLocale(),
    findCustomDomainForSubdomain(store.subdomain).catch(() => null),
    owner ? getSellerStores() : null,
    // The session seller's own account: a team member's would be another account, so it is never read for one.
    owner ? getSellerProfile() : null,
  ]);
  if (!catalog) notFound();
  if (owner && !profile?.data) throw new Error("Failed to load the seller's account");
  const contact = (store.contact ?? {}) as { phone?: string; whatsapp?: string; email?: string };
  const languages = formLanguages(store.supportedLocales);
  // Extra languages only (no query for an Arabic/English store): are their shared storefront words ready (F-144a)?
  const languageStatus = await getStorefrontUiStatus(languages);
  const readOnly = store.status !== "active";
  const currency = parseStoreCurrency(store.settings);

  const initial: StoreGeneralFormValues = {
    name: store.name,
    description: store.description ?? "",
    storeCategory: store.storeCategory ?? "",
    storeCategoryAr: store.storeCategoryAr ?? "",
    // Only a saved niche of the store's industry shows as picked (no guess here).
    niche: nicheForIndustry(parseStoreNiche(store.settings), industryOfCategory({ en: store.storeCategory, ar: store.storeCategoryAr })) ?? "",
    logoUrl: store.logoUrl ?? "",
    bannerUrl: store.bannerUrl ?? "",
    phone: contact.phone ?? "",
    whatsapp: contact.whatsapp ?? "",
    email: contact.email ?? "",
    address: toAddressFormValues(readStoreAddress(store.contact)),
    defaultLocale: store.defaultLocale === "en" ? "en" : "ar",
    supportedLocales: languages,
    currency: currency.currency,
    currencyLabel: currency.label,
  };

  return (
    <>
      <StoreGeneralForm
        languageStatus={languageStatus}
        social={toSocialRows(readStoreSocialLinks(store.contact))}
        shopFilters={parseShopFiltersSetting(store.settings)}
        showSku={parseShowSku(store.settings)}
        storeId={store.id}
        account={
          profile?.data
            ? {
                businessName: profile.data.businessName ?? "",
                policies: {
                  returnPolicy: profile.data.returnPolicy ?? "",
                  shippingPolicy: profile.data.shippingPolicy ?? "",
                  privacyPolicy: profile.data.privacyPolicy ?? "",
                },
              }
            : null
        }
        initial={initial}
        nicheOptions={nicheChoices(
          STORE_INDUSTRIES.map((industry) => industry.id),
          locale,
        )}
        readOnly={readOnly}
        preview={{
          host: storeHostname(store.subdomain, customDomain),
          faviconUrl: store.faviconUrl,
          shareImageUrl: parseStoreSeo(store.seo).shareImageUrl ?? null,
        }}
        countries={countryOptions(locale)}
        // Builder sellers edit the banner in Website › Design.
        bannerInSettings={!storeBuilderEnabled(store.sellerId)}
        // Which of the seller's products this store shows (D24); moved here from /catalog.
        catalog={{
          initialMode: catalog.mode,
          initialSelected: catalog.productIds,
          products: catalogProducts,
          maxProducts: STORE_CATALOG_MAX_PRODUCTS,
        }}
      />
      {!readOnly && <ClearStoreCacheCard storeId={store.id} />}
      {!readOnly && ownStores && (
        // The main store goes last: the account's name and address follow it.
        <DeleteStoreCard storeId={store.id} storeName={store.name} blocked={store.isPrimary && ownStores.stores.length > 1} />
      )}
    </>
  );
}
