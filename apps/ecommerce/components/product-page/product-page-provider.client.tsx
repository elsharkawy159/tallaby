"use client";

import {
  createContext,
  Suspense,
  use,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLocale } from "next-intl";
import { getDefaultProductVariantId } from "@/lib/product-variants";
import { getVariantColor } from "@/lib/variant-colors";
import type { ProductLocale } from "@/lib/product-translations";
import { useCart } from "@/providers/cart-provider";
import { VariantDeepLink } from "./variant-deep-link.client";
import { cartStatusFor, createVariantStore, type ProductVariant } from "./product-page.lib";
import { parseCustomerFields } from "@workspace/lib/products/customer-fields";
import { parseProductPageOptions } from "@workspace/lib/products/page-options";
import { useCustomerInputs, type CustomerInputsState } from "./customer-inputs.client";
import type { Product } from "./product-page.types";

type ProductPageState = {
  product: Product;
  /** The store shows product codes (F-173); false on the marketplace. */
  showSku: boolean;
  /** The selected variant's id (null: the base product). */
  variantId: string | null;
  variant: ProductVariant | null;
  /** The shopper picks a variant; `?variant=` follows. */
  selectVariant: (variantId: string | null) => void;
  /** The selected variant (or the base product) is in the cart. */
  inCart: boolean;
  /** Its quantity in the cart (0 when it is not). */
  cartQuantity: number;
  /** Resolves a `?variant=` token (see `ProductPageDeepLink`). */
  applyVariantToken: (token: string) => void;
  /** The product's "Customer requirements" (F-91) and what the shopper filled. */
  customer: CustomerInputsState;
  /** The checkout open on the page ("Buy from the same page", F-128b): 0 closed, else a number that grows each time it opens. */
  checkout: number;
  /** Null when the product buys the usual way (the cart or the checkout page). */
  openCheckout: (() => void) | null;
  closeCheckout: () => void;
};

const ProductPageContext = createContext<ProductPageState | null>(null);

/**
 * The selected variant of a product page and its cart status, shared by
 * every part of the page (the marketplace `ProductDisplay`, and the store
 * product page's gallery, price, stock, picker and buy box wherever the
 * seller put them). Lifted from `ProductDisplay` unchanged.
 */
export function ProductPageProvider({ product, showSku = false, children }: { product: Product; showSku?: boolean; children: ReactNode }) {
  const { cartItems } = useCart();
  const locale = useLocale() as ProductLocale;
  const [store] = useState(() => createVariantStore(getDefaultProductVariantId(product.productVariants)));
  const selectedVariantId = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  // `?variant=red` from a product-card swatch — resolved after hydration so the
  // page keeps its static shell.
  const applyVariantToken = useCallback(
    (token: string) => store.applyToken(token, product.productVariants, locale),
    [store, product.productVariants, locale]
  );

  // Mirror the selection into `?variant=` via the native History API, which
  // Next syncs with useSearchParams without a server round trip — so the page
  // stays prerendered and the URL stays shareable.
  const selectVariant = useCallback(
    (variantId: string | null) => {
      store.pick(variantId);

      if (typeof window === "undefined") return;

      const variant = variantId
        ? product.productVariants?.find((v) => v.id === variantId)
        : null;
      // Colors give a readable token; anything else falls back to the id,
      // which findVariantIdByToken also resolves.
      const token = variant
        ? (getVariantColor(variant, locale)?.slug ?? variant.id)
        : null;

      const params = new URLSearchParams(window.location.search);
      if (token) params.set("variant", token);
      else params.delete("variant");

      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`
      );
    },
    [store, product.productVariants, locale]
  );

  const variant = useMemo(() => {
    if (!selectedVariantId || !product.productVariants) return null;
    return (
      product.productVariants.find((v) => v.id === selectedVariantId) ?? null
    );
  }, [selectedVariantId, product.productVariants]);

  // Customer requirements (F-91): one set of values for the whole page, so the
  // price, the form and every add button (in-page and the phone dock) agree.
  const customerFields = useMemo(() => parseCustomerFields(product.customerFields), [product.customerFields]);
  const customer = useCustomerInputs(customerFields);

  // Check if the selected variant (or base product if no variant) is in cart.
  // A product with customer requirements is never "in the cart": every add is
  // its own line (another name or photo), so the add button always stays.
  const cartStatus = useMemo(
    () =>
      customerFields.length
        ? { isInCart: false, quantity: 0 }
        : cartStatusFor(cartItems, product.id, selectedVariantId),
    [cartItems, product.id, selectedVariantId, customerFields.length]
  );

  const buyOnPage = useMemo(() => parseProductPageOptions(product.pageOptions)?.buyOnPage === true, [product.pageOptions]);
  const [checkout, setCheckout] = useState({ open: false, count: 0 });
  const openCheckout = useCallback(() => setCheckout(({ count }) => ({ open: true, count: count + 1 })), []);
  const closeCheckout = useCallback(() => setCheckout(({ count }) => ({ open: false, count })), []);

  const value = useMemo<ProductPageState>(
    () => ({
      product,
      showSku,
      variantId: selectedVariantId,
      variant,
      selectVariant,
      inCart: cartStatus.isInCart,
      cartQuantity: cartStatus.quantity,
      applyVariantToken,
      customer,
      checkout: checkout.open ? checkout.count : 0,
      openCheckout: buyOnPage ? openCheckout : null,
      closeCheckout,
    }),
    [product, showSku, selectedVariantId, variant, selectVariant, cartStatus, applyVariantToken, customer, checkout, buyOnPage, openCheckout, closeCheckout]
  );

  return <ProductPageContext value={value}>{children}</ProductPageContext>;
}

/** The page's state, or null outside a product page (product cards). */
export function useOptionalProductPage(): ProductPageState | null {
  return use(ProductPageContext);
}

export function useProductPage(): ProductPageState {
  const state = use(ProductPageContext);
  if (!state) throw new Error("useProductPage must be used inside ProductPageProvider");
  return state;
}

/**
 * Applies `?variant=` to the page's selection. Rendered once per page, in
 * its own <Suspense> boundary (see `VariantDeepLink`).
 */
export function ProductPageDeepLink() {
  const { applyVariantToken } = useProductPage();
  return (
    <Suspense fallback={null}>
      <VariantDeepLink onToken={applyVariantToken} />
    </Suspense>
  );
}
