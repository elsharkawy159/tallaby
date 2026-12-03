"use client";

import { Button } from "@workspace/ui/components/button";
import { ShoppingBag, ShoppingCart, Loader2, Zap } from "lucide-react";
import type { AddToCartButtonProps } from "./product-card.types";
import { useTranslations } from "next-intl";
import { notifyCartItemAdded, useCart } from "@/providers/cart-provider";
import { trackCommerceEvent } from "@/lib/storefront-events.client";
import { toMetaContentIds } from "@/lib/meta/meta.product";
import { useCurrencyCode } from "@/lib/currency-label.client";
import { useRouter } from "@/i18n/navigation";
import { useOptionalProductPage } from "@/components/product-page/product-page-provider.client";

const sizeStyles = {
  sm: {
    icon: "size-3.5 shrink-0 md:size-4",
    loader: "size-3.5 shrink-0 md:size-4",
  },
  default: {
    icon: "size-4 shrink-0 md:size-5",
    loader: "size-4 shrink-0 md:size-5",
  },
  lg: {
    icon: "size-4 shrink-0 md:size-6",
    loader: "size-5 shrink-0 md:size-6",
  },
} as const;

export const AddToCartButton = ({
  productId,
  quantity = 1,
  variantId,
  disabled = false,
  className,
  size = "default",
  variant = "default",
  showIcon = true,
  showText = true,
  stock = 1,
  buyNow = false,
  label,
  icon = "cart",
  lines,
  ariaLabel,
}: AddToCartButtonProps) => {
  const { addToCart, addLinesToCart, isProductLoading } = useCart();
  const router = useRouter();
  const currency = useCurrencyCode();
  const tProduct = useTranslations("product");
  const isLoading = isProductLoading(productId);
  // On its own product page, the customer requirements (F-91) go with the add.
  const page = useOptionalProductPage();
  const customer = page && page.product.id === productId && page.customer.fields.length ? page.customer : null;
  // "Buy from the same page" (F-128b): the checkout opens here instead of its own page.
  const openCheckout = page && page.product.id === productId ? page.openCheckout : null;

  const handleAddToCart = async () => {
    const customerInputs = customer ? customer.collect() : undefined;
    if (customerInputs === null) return;
    // Several variants at once (the product page's pieces): one line each.
    const result =
      lines && lines.length > 1
        ? await addLinesToCart({ productId, lines, customerInputs })
        : await addToCart({ productId, quantity, variantId, customerInputs });
    if (!result.success && customer && result.customerInputErrors?.length) customer.setErrors(result.customerInputErrors);

    if (result.success) {
      const value = "value" in result ? result.value : Number(result.data?.price ?? 0) * quantity;

      trackCommerceEvent(
        "AddToCart",
        {
          content_ids: toMetaContentIds([productId]),
          content_type: "product",
          value,
          currency,
        },
        result.metaEventId ? { eventId: result.metaEventId } : undefined
      );

      if (buyNow && openCheckout) openCheckout();
      else if (buyNow) router.push("/cart/checkout");
      else notifyCartItemAdded();
    }
  };

  const isOutOfStock = Number(stock) <= 0;
  if (isOutOfStock) return null;

  const styles = sizeStyles[size] || sizeStyles.default;

  return (
    <Button
      className={className}
      onClick={handleAddToCart}
      disabled={disabled || isLoading || Number(stock) === 0 || Boolean(customer?.uploading)}
      size={size}
      variant={variant}
      aria-label={ariaLabel}
    >
      {isLoading ? (
        <Loader2 className={`${styles.loader} animate-spin`} />
      ) : (
        showIcon &&
        (buyNow ? (
          <Zap className={styles.icon} />
        ) : icon === "bag" ? (
          <ShoppingBag className={styles.icon} />
        ) : (
          <ShoppingCart className={styles.icon} />
        ))
      )}
      {showText && (
        <span>
          {isLoading
            ? tProduct("adding")
            : (label || tProduct(buyNow ? "buyNow" : "addToCart"))}
        </span>
      )}
    </Button>
  );
};
