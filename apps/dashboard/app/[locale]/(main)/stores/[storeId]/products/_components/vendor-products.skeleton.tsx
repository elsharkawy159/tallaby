import { ArrowDownUp, PlusIcon, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { SellerButton } from "@/components/seller-ui";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  PRODUCTS_SEARCH_BOX,
  PRODUCTS_TABS_ROW,
  PRODUCTS_TOOLBAR,
  ProductsGridSkeleton,
  ProductsHeader,
  ProductsTabBadge,
  productsTabClass,
} from "./products-frame";
import type { ProductsTab } from "./products-view.lib";

/** The tabs every store has; the live page adds Bundles and No weight for stores with some. */
const TABS: ProductsTab[] = ["all", "published", "draft", "lowStock", "outOfStock"];

/**
 * The page in the static shell, shown the moment the menu link is clicked: the
 * real title, tabs and buttons. It can't know which store or filters the URL
 * names, so nothing here can be pressed (a link could only open the selected
 * store's form, maybe another store). The live header replaces it without
 * waiting for the database.
 */
export function VendorProductsSkeleton() {
  const t = useTranslations("products.list");
  const tIo = useTranslations("products.importExport");
  return (
    <div className="flex flex-col gap-4">
      <ProductsHeader
        count={null}
        actions={
          <>
            <SellerButton variant="outline" disabled className="disabled:opacity-100">
              <ArrowDownUp aria-hidden />
              {tIo("trigger")}
            </SellerButton>
            <SellerButton disabled className="disabled:opacity-100">
              <PlusIcon aria-hidden />
              {t("addNew")}
            </SellerButton>
          </>
        }
      />
      <div className={PRODUCTS_TABS_ROW} aria-hidden>
        {TABS.map((tab) => (
          <span key={tab} className={productsTabClass(tab === "all")}>
            {t(`tabs.${tab}`)}
            <ProductsTabBadge tab={tab} on={tab === "all"} />
          </span>
        ))}
      </div>
      <div className={PRODUCTS_TOOLBAR} aria-hidden>
        <span className={PRODUCTS_SEARCH_BOX}>
          <Search className="size-4 shrink-0" />
          <span className="truncate text-(length:--s-fs-md) text-(--s-placeholder)">{t("searchPlaceholder")}</span>
        </span>
        <Skeleton className="h-(--s-h-control) w-32 rounded-full" />
        <Skeleton className="h-(--s-h-control) w-32 rounded-full" />
        <Skeleton className="ms-auto h-(--s-h-control) w-20 rounded-full" />
      </div>
      <ProductsGridSkeleton />
    </div>
  );
}
