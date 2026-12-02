"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { startCodeActions, type CodeActionsHost } from "@workspace/store-sections/client";
import { getCodeProduct } from "@/actions/code-product";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useCurrencyCode } from "@/lib/currency-label.client";
import { toMetaContentIds } from "@/lib/meta/meta.product";
import { codeProductStep, isSamePath, type CodeProduct } from "@/lib/store-site/code-product.lib";
import { trackCommerceEvent } from "@/lib/storefront-events.client";
import { notifyCartItemAdded, useCart } from "@/providers/cart-provider";

/**
 * Makes the buttons of code sections work (ROADMAP F-119b, code-blocks design
 * §3.3): `data-tl-action`, links to an id and the cart count, only inside
 * `.code-node`. Mounted once by StorefrontShell. The page behaviour is
 * `startCodeActions`; this is its cart: the same add, events and messages as
 * `AddToCartButton`, so every server rule applies. Renders nothing.
 */
export function CodeActions() {
  const { addToCart, cartItems, isInCart } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const currency = useCurrencyCode();
  const tProduct = useTranslations("product");
  const tToast = useTranslations("toast");

  // As the store's cart badge counts.
  const count = cartItems.filter((item) => !item.savedForLater).reduce((sum, item) => sum + item.quantity, 0);

  const onProduct: CodeActionsHost["onProduct"] = async (action, productId) => {
    let product: CodeProduct | null;
    try {
      product = await getCodeProduct(productId);
    } catch (error) {
      console.error("[code-actions] product lookup failed", error);
      toast.error(tToast("failedToAddItem"));
      return;
    }
    const step = codeProductStep(product, action, isInCart(productId));
    if (!product || step === "unavailable") {
      toast.error(tToast("failedToAddItem"));
    } else if (step === "out-of-stock") {
      toast.error(tProduct("outOfStock"));
    } else if (step === "checkout") {
      router.push("/cart/checkout");
    } else if (step === "product-page") {
      // On its own page already: the options are at the top.
      if (isSamePath(pathname, product.href)) window.scrollTo({ top: 0, behavior: "smooth" });
      else router.push(product.href);
    } else {
      const result = await addToCart({ productId, quantity: 1 });
      // The cart provider has shown the reason.
      if (!result.success) return;
      trackCommerceEvent(
        "AddToCart",
        { content_ids: toMetaContentIds([productId]), content_type: "product", value: Number(result.data?.price ?? 0), currency },
        result.metaEventId ? { eventId: result.metaEventId } : undefined,
      );
      if (action === "buy-now") router.push("/cart/checkout");
      else notifyCartItemAdded();
    }
  };

  // The listeners start once and always use the latest render's cart.
  const latest = useRef({ onProduct, count });
  const actions = useRef<ReturnType<typeof startCodeActions> | null>(null);
  useEffect(() => {
    latest.current = { onProduct, count };
  });
  useEffect(() => {
    const started = startCodeActions(document, {
      onProduct: (action, productId) => latest.current.onProduct(action, productId),
      cartCount: () => latest.current.count,
    });
    actions.current = started;
    return () => {
      actions.current = null;
      started.stop();
    };
  }, []);
  useEffect(() => {
    actions.current?.refresh();
  }, [count]);
  return null;
}
