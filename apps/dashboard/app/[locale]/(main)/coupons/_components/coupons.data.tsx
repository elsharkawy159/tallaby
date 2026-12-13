import { getSellerCouponsPage } from "@/actions/coupons";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { CouponsView } from "./coupons.client";

/** Coupons of the store in the address (`/stores/<id>/coupons`, F-145d), already checked by the page. */
export async function CouponsData({ storeId }: { storeId: string }) {
  const page = await getSellerCouponsPage(storeId);
  // The product picker and product targets use the page's store (F-87c).
  return (
    <ProductStoreProvider storeId={page.productStoreId ?? ""}>
      <CouponsView {...page} />
    </ProductStoreProvider>
  );
}
