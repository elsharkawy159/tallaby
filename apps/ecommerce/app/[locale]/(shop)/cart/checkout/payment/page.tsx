import { Link } from "@/i18n/navigation";
import { storeRedirect } from "@/i18n/store-navigation.server";
import { getLocale, getTranslations } from "next-intl/server";
import { DynamicBreadcrumb } from "@/components/layout/dynamic-breadcrumb";
import { Button } from "@workspace/ui/components/button";
import { redirect as redirectExternal } from "next/navigation";
import {
  createPaymentCheckoutUrl,
  getPaymentOrder,
} from "@/actions/payment";
import { buildOrderPagePath } from "@/lib/order-access-token";
import { generateNoIndexMetadata } from "@/lib/metadata";
import type { Metadata } from "next";
import { PaymentOrderSummary } from "./_components/payment-order-summary";
import { PaymobIframe } from "./_components/paymob-iframe";
import { ManualPaymentInstructions } from "./_components/manual-payment-instructions";
import {
  isManualPaymentMethod,
  marketplacePaymentRecipient,
  sellerPaymentRecipient,
} from "@/lib/manual-payment-methods";
import { readSellerPayment } from "@workspace/lib/payments/store-methods";
import { computeManualRemainderAmount } from "@workspace/lib/orders/payment";
import { readOrderDeposit } from "@workspace/lib/orders/cod-deposit";
import { gatewaySupportsCurrency } from "@workspace/lib/payments/store-methods";
import { readOrderDepositGateway } from "@workspace/lib/payments/store-gateways";
import { DepositPayment, type DepositTransferOption } from "./_components/deposit-payment.client";

export const metadata: Metadata = generateNoIndexMetadata();

// Allowed to block: the order in the URL and its payment state decide the whole
// page. It is never cached and streams behind the host shell's <Suspense>.
export const instant = false;

interface PaymentPageProps {
  searchParams: Promise<{ orderId?: string }>;
}

export default async function CheckoutPaymentPage({
  searchParams,
}: PaymentPageProps) {
  const { orderId } = await searchParams;
  const t = await getTranslations("checkout");
  const locale = await getLocale();

  if (!orderId) {
    await storeRedirect({ href: "/cart/checkout", locale });
  }

  const result = await getPaymentOrder(orderId as string);

  if (!result.success || !result.data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-gray-50 to-white">
        <div className="text-center">
          <h1 className="text-xl md:text-2xl font-bold mb-2">
            {t("checkoutUnavailable")}
          </h1>
          <p className="text-xs md:text-sm text-gray-600 mb-6">
            {result.error || t("pleaseSignIn")}
          </p>
          <Button asChild>
            <Link href="/cart/checkout" prefetch={false}>{t("backToCart")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const order = result.data;

  // A COD order with a deposit (ROADMAP.md F-21): pay the deposit to the store.
  const deposit = order.paymentMethod === "cash_on_delivery" ? readOrderDeposit(order) : null;
  if (deposit) {
    if (deposit.status === "paid" || order.status === "cancelled") {
      await storeRedirect({ href: buildOrderPagePath(order.id), locale });
    }
    const snapshot = (order.metadata as { deposit?: { transfers?: unknown[] } } | null)?.deposit;
    const transfers: DepositTransferOption[] = (snapshot?.transfers ?? []).flatMap((raw) => {
      const details = readSellerPayment({ sellerPayment: raw });
      return details ? [{ method: details.method, recipient: sellerPaymentRecipient(details) }] : [];
    });
    const gateway = readOrderDepositGateway(order.metadata);
    const card = Boolean(gateway && gatewaySupportsCurrency(gateway.provider, order.currency || "EGP"));
    return (
      <div className="min-h-screen flex flex-col bg-linear-to-b from-gray-50 to-white">
        <DynamicBreadcrumb />
        <main className="flex-1 py-4 md:py-6 pb-12 md:pb-16 max-w-4xl w-full px-4 mx-auto">
          <div className="space-y-4 md:space-y-6">
            <DepositPayment
              orderId={order.id}
              orderNumber={order.orderNumber ?? null}
              currency={order.currency || "EGP"}
              amount={deposit.amountPiastres / 100}
              remainder={deposit.remainderPiastres / 100}
              card={card}
              transfers={transfers}
            />
            <PaymentOrderSummary order={order} />
          </div>
        </main>
      </div>
    );
  }

  if (order.paymentStatus === "paid" || order.status === "confirmed") {
    await storeRedirect({ href: buildOrderPagePath(order.id), locale });
  }

  if (isManualPaymentMethod(order.paymentMethod)) {
    const remainderAmount = computeManualRemainderAmount(
      order.totalAmount,
      order.metadata,
    );
    // A storefront order is paid to the store's own details, snapshotted at
    // checkout; marketplace orders go to Tallaby's account.
    const sellerPayment = readSellerPayment(order.metadata);
    const recipient = sellerPayment
      ? sellerPaymentRecipient(sellerPayment)
      : marketplacePaymentRecipient(order.paymentMethod);

    return (
      <div className="min-h-screen flex flex-col bg-linear-to-b from-gray-50 to-white">
        <DynamicBreadcrumb />
        <main className="flex-1 py-4 md:py-6 pb-12 md:pb-16 max-w-4xl px-4 mx-auto">
          <div className="mb-4 md:mb-6">
            <h1 className="text-lg md:text-2xl font-bold tracking-tight">
              {t("paymentInstructions")}
            </h1>
          </div>
          <div className="space-y-4 md:space-y-6">
            <PaymentOrderSummary order={order} />
            <ManualPaymentInstructions
              orderId={order.id}
              orderNumber={order.orderNumber ?? null}
              method={order.paymentMethod}
              amount={remainderAmount.toFixed(2)}
              currency={order.currency || "EGP"}
              recipient={recipient}
            />
          </div>
        </main>
      </div>
    );
  }

  if (order.paymentMethod !== "online_payment") {
    await storeRedirect({ href: buildOrderPagePath(order.id), locale });
  }

  const checkout = await createPaymentCheckoutUrl(order.id);

  if (!checkout.success || !checkout.data?.checkoutUrl) {
    return (
      <div className="min-h-screen flex flex-col bg-linear-to-b from-gray-50 to-white">
        <DynamicBreadcrumb />
        <main className="container flex items-center justify-center py-12">
          <div className="text-center max-w-md">
            <h1 className="text-xl md:text-2xl font-bold mb-2">
              {t("paymentFailed")}
            </h1>
            <p className="text-sm text-muted-foreground mb-6">
              {checkout.error || t("paymentFailed")}
            </p>
            <Button asChild>
              <Link href="/cart/checkout" prefetch={false}>{t("backToCart")}</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (checkout.data.presentation === "redirect") {
    redirectExternal(checkout.data.checkoutUrl);
  }

  return (
    <div className="min-h-screen flex flex-col bg-linear-to-b from-gray-50 to-white">
      <DynamicBreadcrumb />
      <main className="container flex-1 py-4 md:py-6 pb-12 md:pb-16">
        <div className="mb-4 md:mb-6">
          <h1 className="text-lg md:text-2xl font-bold tracking-tight">
            {t("paymentProcessing")}
          </h1>
          <p className="mt-1 text-xs md:text-sm text-muted-foreground">
            {t("paymentProcessingNote")}
          </p>
        </div>

        <div className="space-y-4 md:space-y-6">
          <PaymentOrderSummary order={order} />
          <PaymobIframe
            checkoutUrl={checkout.data.checkoutUrl}
            title={t("payWithCard")}
          />
        </div>
      </main>
    </div>
  );
}
