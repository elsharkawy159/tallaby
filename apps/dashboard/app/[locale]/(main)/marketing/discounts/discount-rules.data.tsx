import { getLocale } from "next-intl/server";
import { parseStoreCurrency } from "@workspace/lib";
import { parseStoreOfferSwitches } from "@workspace/lib/stores/offer-switches";
import { getStore } from "@workspace/lib/stores/server";
import { asc, db, sellerProductCategories } from "@workspace/db";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { requireSellerOrStaff } from "@/lib/auth/store-or-staff.server";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { OfferOffNote } from "@/app/[locale]/(main)/stores/[storeId]/marketing/tools/offer-off-note";
import { DiscountRulesView } from "./discount-rules.client";
import { listDiscountRules } from "./discount-rules.server";
import { labelStoreCategories } from "@/lib/stores/category-labels.lib";

/**
 * Automatic discounts of the store in the address (ROADMAP.md F-13a, F-145d:
 * `/stores/<id>/marketing/discounts`), already checked by the page as the
 * session seller's own. Saves still name their store and check it on the server.
 */
export async function DiscountRulesData({ storeId }: { storeId: string }) {
  // A store shared with the session user (F-09d, marketing.manage) reads in the OWNER's account.
  const [{ seller }, locale, catalogSplit] = await Promise.all([
    requireSellerOrStaff(storeId, "marketing.manage"),
    getLocale(),
    isSwitchOn("stores_catalog_split"),
  ]);
  const [rules, storeRow, categories] = await Promise.all([
    listDiscountRules(storeId),
    getStore(seller.sellerId, storeId),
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
      .where(taxonomyInStore(sellerProductCategories, { sellerId: seller.sellerId, storeId, catalogSplit }))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt)),
  ]);

  return (
    <>
      {!parseStoreOfferSwitches(storeRow?.settings).automaticDiscounts && <OfferOffNote storeId={storeId} tool="automaticDiscounts" />}
      {/* The gift product picker lists this store's products (F-87c); the save checks them again. */}
      <ProductStoreProvider storeId={storeId}>
        <DiscountRulesView
          key={storeId}
          storeId={storeId}
          money={parseStoreCurrency(storeRow?.settings)}
          initial={rules}
          // Tree order, each with its full path: "Main › Sub › Sub" (0171, 0201).
          categories={labelStoreCategories(categories, locale)}
        />
      </ProductStoreProvider>
    </>
  );
}
