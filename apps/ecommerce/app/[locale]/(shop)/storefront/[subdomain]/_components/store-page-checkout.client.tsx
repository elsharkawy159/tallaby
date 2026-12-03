"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { loadPageCheckout } from "@/actions/page-checkout";
import { CheckoutData } from "@/app/[locale]/(shop)/cart/checkout/_components/checkout.data";
import { MetaInitiateCheckout } from "@/components/meta/meta-initiate-checkout.client";
import { Link } from "@/i18n/navigation";
import { CurrencyLabelProvider, useCurrencyCode } from "@/lib/currency-label.client";

type PageCheckout = NonNullable<Awaited<ReturnType<typeof loadPageCheckout>>>;

/**
 * "Buy from the same page" (F-128b): the store's real checkout under the buy
 * box, opened by "Buy now" once the product is in the cart. Same form, prices,
 * payment methods and `createOrder` as `/cart/checkout`, in one column.
 * Mounted with a new `key` each time the shopper presses the button, so it
 * always reads the cart as it is.
 */
export function StorePageCheckout({ onClose }: { onClose: () => void }) {
  const t = useTranslations("checkout");
  const tCommon = useTranslations("common");
  const currency = useCurrencyCode();
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<PageCheckout | null | "failed">(null);

  useEffect(() => {
    let cancelled = false;
    loadPageCheckout().then(
      (loaded) => !cancelled && setData(loaded ?? "failed"),
      () => !cancelled && setData("failed"),
    );
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    ref.current?.focus({ preventScroll: true });
    return () => {
      cancelled = true;
    };
  }, []);

  const loaded = data && data !== "failed" ? data : null;
  // As the checkout page reads them: the saved-for-later lines are not bought.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- getCheckoutData's merged cart has no exported type; the checkout page reads it the same way
  const checkout = loaded?.checkoutData as any;
  const lines: { productId: string; quantity: number; savedForLater?: boolean | null }[] = (checkout?.cart?.cartItems ?? []).filter(
    (line: { savedForLater?: boolean | null }) => !line.savedForLater,
  );

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={t("checkout")}
      // The checkout is drawn on white everywhere, as on its own page.
      className="mt-5 min-w-0 scroll-mt-24 rounded-2xl border border-gray-200 bg-white p-3 text-gray-900 outline-none md:p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t("completeOrderDetails")}</h2>
        <button type="button" onClick={onClose} aria-label={tCommon("close")} className="grid size-10 shrink-0 place-items-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {data === null && (
        <div role="status" className="grid min-h-60 place-items-center">
          <LoaderCircle className="size-6 animate-spin text-gray-400" aria-hidden />
          <span className="sr-only">{tCommon("loading")}</span>
        </div>
      )}

      {/* Never a dead end: the checkout page shows the reason. */}
      {data === "failed" && (
        <p className="py-6 text-center text-sm">
          <Link href="/cart/checkout" className="font-bold underline">
            {t("checkout")}
          </Link>
        </p>
      )}

      {loaded && (
        <>
          {checkout.cart?.id && lines.length > 0 && (
            <MetaInitiateCheckout
              cartId={checkout.cart.id}
              productIds={lines.map((line) => line.productId)}
              value={Number(checkout.summary?.totalAfterDiscount ?? checkout.summary?.total ?? 0)}
              numItems={lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0)}
              currency={checkout.cart.currency || currency}
            />
          )}
          <CurrencyLabelProvider label={checkout.currencyLabel} currency={checkout.currency}>
            <CheckoutData
              checkoutData={checkout}
              addresses={loaded.addresses}
              defaultAddress={loaded.defaultAddress}
              isLoggedIn={loaded.isLoggedIn}
              onPage={{ onEmpty: onClose }}
            />
          </CurrencyLabelProvider>
        </>
      )}
    </section>
  );
}
