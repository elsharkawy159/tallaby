"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { startCodeActions, type CodeActionsHost } from "@workspace/store-sections/client";
import { getCodeProduct, getCodeWishlist } from "@/actions/code-product";
import { addToWishlist, removeFromWishlist } from "@/actions/wishlist";
import { useAuthDialog } from "@/hooks/use-auth-dialog";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useCurrencyCode } from "@/lib/currency-label.client";
import { toMetaContentIds } from "@/lib/meta/meta.product";
import { codeProductStep, isSamePath, type CodeProduct } from "@/lib/store-site/code-product.lib";
import { trackCommerceEvent } from "@/lib/storefront-events.client";
import { WISHLIST_ITEMS_QUERY_KEY } from "@/lib/wishlist/use-wishlist-items";
import { useAuthUserContext } from "@/providers/auth-provider";
import { notifyCartItemAdded, useCart } from "@/providers/cart-provider";
import { useServerMessage } from "@/hooks/use-server-message";

/**
 * Makes the buttons of code sections work (ROADMAP F-119b, code-blocks design
 * §3.3): `data-tl-action`, links to an id and the cart count, only inside
 * `.code-node`. Mounted once by StorefrontShell. The page behaviour is
 * `startCodeActions`; this is its cart and wishlist: the same add, events and
 * messages as `AddToCartButton` and `StoreWishlistButton`, so every server rule
 * applies. Renders nothing.
 */
export function CodeActions() {
  const { addToCart, cartItems, isInCart } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const currency = useCurrencyCode();
  const tProduct = useTranslations("product");
  const tToast = useTranslations("toast");
  const say = useServerMessage();

  // As the store's cart badge counts.
  const count = cartItems.filter((item) => !item.savedForLater).reduce((sum, item) => sum + item.quantity, 0);

  // Asked only for a signed-in shopper on a page that has a wishlist button.
  const { user, isLoading: userLoading } = useAuthUserContext();
  const openAuth = useAuthDialog((s) => s.open);
  const [hasHearts, setHasHearts] = useState(false);
  const queryClient = useQueryClient();
  const wishlist = useQuery({ queryKey: ["code-wishlist"], queryFn: () => getCodeWishlist(), enabled: hasHearts && Boolean(user), staleTime: 30_000, refetchOnWindowFocus: false, retry: false });
  const wished = user ? (wishlist.data ?? []) : [];
  const wishedKey = wished.map((item) => item.productId).join();

  const toggleWishlist = async (productId: string) => {
    if (userLoading) return;
    if (!user) return openAuth("signin");
    const entry = wished.find((item) => item.productId === productId);
    try {
      // Only this store's products: the section names the id, the server knows the store.
      if (!entry && !(await getCodeProduct(productId))) return;
      const result = entry ? await removeFromWishlist(entry.id) : await addToWishlist({ productId });
      if (!result.success) {
        toast.error(say(result.error, tToast(entry ? "failedToRemoveFromWishlist" : "failedToAddToWishlist")));
        return;
      }
      await Promise.all([["code-wishlist"], WISHLIST_ITEMS_QUERY_KEY, ["wishlists"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      toast.success(tToast(entry ? "removedFromWishlist" : "addedToWishlist"));
    } catch (error) {
      console.error("[code-actions] wishlist failed", error);
      toast.error(tToast("wishlistError"));
    }
  };

  const onProduct: CodeActionsHost["onProduct"] = async (action, productId) => {
    if (action === "wishlist") return toggleWishlist(productId);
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
  const isWished = (productId: string) => wished.some((item) => item.productId === productId);
  const latest = useRef({ onProduct, count, isWished });
  const actions = useRef<ReturnType<typeof startCodeActions> | null>(null);
  useEffect(() => {
    latest.current = { onProduct, count, isWished };
  });
  useEffect(() => {
    const started = startCodeActions(document, {
      onProduct: (action, productId) => latest.current.onProduct(action, productId),
      cartCount: () => latest.current.count,
      isWished: (productId) => {
        setHasHearts(true);
        return latest.current.isWished(productId);
      },
    });
    actions.current = started;
    return () => {
      actions.current = null;
      started.stop();
    };
  }, []);
  useEffect(() => {
    actions.current?.refresh();
  }, [count, wishedKey]);
  return null;
}
