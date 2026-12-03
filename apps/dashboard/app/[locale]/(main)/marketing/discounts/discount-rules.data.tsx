import { getLocale, getTranslations } from "next-intl/server";
import { parseStoreCurrency } from "@workspace/lib";
import { getStore } from "@workspace/lib/stores/server";
import { asc, db, sellerProductCategories } from "@workspace/db";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { PageHeader } from "@/components/seller-ui";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { DiscountRulesView } from "./discount-rules.client";
import { listDiscountRules } from "./discount-rules.server";
import { labelStoreCategories } from "@/lib/stores/category-labels.lib";

/**
 * Automatic discounts of one store the session's seller owns (ROADMAP.md F-13a):
 * the sidebar's active store (stores are separate; switching it refreshes the
 * page). Saves still name their store and check it on the server.
 */
export async function DiscountRulesData() {
  const [seller, { selected: store }, t, locale, catalogSplit] = await Promise.all([
    requireSeller(),
    getSellerStores(),
    getTranslations("discountRules"),
    getLocale(),
    isSwitchOn("stores_catalog_split"),
  ]);
  const [rules, storeRow, categories] = await Promise.all([
    store ? listDiscountRules(store.id) : [],
    store ? getStore(seller.sellerId, store.id) : null,
    db
      .select({
        id: sellerProductCategories.id,
        name: sellerProductCategories.name,
        nameAr: sellerProductCategories.nameAr,
        parentId: sellerProductCategories.parentId,
        position: sellerProductCategories.position,
      })
      .from(sellerProductCategories)
      // The category scope picker: the store's list (the seller's before the split, F-87d); the save checks it again.
      .where(taxonomyInStore(sellerProductCategories, { sellerId: seller.sellerId, storeId: store?.id ?? null, catalogSplit }))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt)),
  ]);

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {/* The gift product picker lists this store's products (F-87c); the save checks them again. */}
      <ProductStoreProvider storeId={store?.id ?? ""}>
        <DiscountRulesView
          key={store?.id ?? "none"}
          storeId={store?.id ?? null}
          money={parseStoreCurrency(storeRow?.settings)}
          initial={rules}
          // Tree order, each with its full path: "Main › Sub › Sub" (0171, 0201).
          categories={labelStoreCategories(categories, locale)}
        />
      </ProductStoreProvider>
    </>
  );
}
