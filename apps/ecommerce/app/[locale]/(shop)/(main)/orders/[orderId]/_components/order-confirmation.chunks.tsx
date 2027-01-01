import {
  CheckCircle,
  Package,
  Store,
  Truck,
  User,
  Calendar,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardTitle,
} from "@workspace/ui/components/card";
import { Badge } from "@workspace/ui/components/badge";
import { Link } from "@/i18n/navigation";
import type { OrderConfirmationData } from "./order-confirmation.types";
import {
  formatDate,
  getOrderStatusStyle,
  isCancelOrderEnabled,
} from "./order-confirmation.lib";
import { Button } from "@workspace/ui/components/button";
import { currencyDefaultLabel, formatPrice } from "@workspace/lib";
import { OrderStatusTracker } from "./order-status-tracker";
import { DeliveryTimeline } from "./delivery-timeline";
import { OrderItemsList } from "./order-items-list";
import { OrderStoreReviewCard } from "./order-store-review-card";
import { OrderCancelButton } from "./order-cancel-button";
import { cn } from "@/lib/utils";
import { orderDiscountLabel } from "@/lib/order-discount-label";
import { getTranslations } from "next-intl/server";
import { MetaPurchase } from "@/components/meta/meta-purchase.client";
import { OrderPaymentProof } from "./order-payment-proof";

interface OrderConfirmationContentProps {
  data: OrderConfirmationData;
  locale: string;
  autoExpandReviewItemId?: string;
  /** The verified access link the page was opened with (guest orders). */
  accessToken?: string;
  /** Where "Need help?" leads: the store's WhatsApp or phone, or Tallaby's. */
  supportHref: string | null;
  /** Store websites: the seller's thank-you block (F-25b), under the header. */
  thankYou?: React.ReactNode;
  /** Store websites: "Order again" for the order's owner (F-01e). */
  reorder?: React.ReactNode;
  /** EasyKash cash payment: the Fawry / Aman payment number (F-98e). */
  paymentVoucher?: React.ReactNode;
}

export async function OrderConfirmationContent({
  data,
  locale,
  autoExpandReviewItemId,
  accessToken,
  supportHref,
  thankYou,
  reorder,
  paymentVoucher,
}: OrderConfirmationContentProps) {
  const t = await getTranslations("orders");
  const tCheckout = await getTranslations("checkout");
  const { order, orderItems, storeSellers, shipments, shippingAddress, summary, pickup, answers } = data;
  const metaProductIds = orderItems.map((item) => item.productId);
  const currencyLabel = currencyDefaultLabel(order.currency);

  const getStatusLabel = (status: string): string => {
    if (pickup && status === "out_for_delivery") return t("readyForPickup");
    if (pickup && status === "delivered") return t("pickedUp");
    // Map status to translation key format
    const statusMap: Record<string, string> = {
      pending: "pending",
      payment_processing: "paymentProcessing",
      confirmed: "confirmed",
      shipping_soon: "shippingSoon",
      shipped: "shipped",
      out_for_delivery: "outForDelivery",
      delivered: "delivered",
      cancelled: "cancelled",
      refund_requested: "refundRequested",
      refunded: "refunded",
      returned: "returned",
    };
    const translationKey = statusMap[status] || status;
    try {
      return t(translationKey as any);
    } catch {
      return (
        status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ")
      );
    }
  };

  const MANUAL_PAYMENT_METHODS = ["instapay", "vodafone_cash", "e_cash", "we_pay", "orange_cash"];
  const isAwaitingManualVerification =
    MANUAL_PAYMENT_METHODS.includes(order.paymentMethod) &&
    order.paymentStatus === "pending";

  const getPaymentMethodLabel = (paymentMethod: string): string => {
    if (pickup && paymentMethod === "cash_on_delivery") return t("payAtStore");
    // Map payment method to translation key
    const paymentMethodMap: Record<string, string> = {
      cash_on_delivery: "cashOnDelivery",
      seller_collected: "paidToStore",
      cash: "cashOnDelivery",
      online_payment: "payByCard",
      card: "payByCard",
      credit_card: "payByCard",
      debit_card: "payByCard",
      wallet: "walletBalance",
      bank_transfer: "bankTransfer",
      instapay: "instapay",
      vodafone_cash: "vodafoneCash",
      e_cash: "eCash",
      we_pay: "wePay",
      orange_cash: "orangeCash",
    };
    const translationKey =
      paymentMethodMap[paymentMethod.toLowerCase()] || paymentMethod;
    try {
      return t(translationKey as any);
    } catch {
      return (
        paymentMethod.charAt(0).toUpperCase() +
        paymentMethod.slice(1).replace(/_/g, " ")
      );
    }
  };

  const nextSteps = pickup
    ? [
        { title: t("pickupPreparing"), text: t("pickupPreparingDescription") },
        { title: t("readyForPickup"), text: t("pickupReadyDescription") },
        { title: t("pickupCollect"), text: t("pickupCollectDescription") },
      ]
    : order.digitalOnly
    ? [
        { title: t("digitalNextPayment"), text: t("digitalNextPaymentDescription") },
        { title: t("digitalNextFile"), text: t("digitalNextFileDescription") },
      ]
    : [
        { title: t("orderProcessing"), text: t("orderProcessingDescription") },
        { title: t("shippingNotification"), text: t("shippingNotificationDescription") },
        { title: t("delivery"), text: t("deliveryDescription") },
      ];

  return (
    <div className="space-y-4 md:space-y-8 px-4 max-w-6xl mx-auto">
      <MetaPurchase
        orderId={order.id}
        productIds={metaProductIds}
        value={summary.totalAmount}
        numItems={summary.itemCount}
        currency={order.currency}
      />
      {/* Success Header */}
      <div className="text-center space-y-3 md:space-y-4">
        <div className="flex justify-center">
          <div className="relative">
            <div
              className={cn(
                "w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center",
                order.status === "pending"
                  ? "bg-primary/10"
                  : getOrderStatusStyle(order.status).bg
              )}
            >
              <CheckCircle
                className={cn(
                  "w-8 h-8 md:w-12 md:h-12",
                  order.status === "pending"
                    ? "text-primary"
                    : getOrderStatusStyle(order.status).text
                )}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-xl md:text-3xl font-bold text-foreground">
            {order.status === "pending"
              ? t("orderPlaced")
              : getStatusLabel(order.status)}
          </h1>
          <p className="text-xs md:text-lg text-muted-foreground">
            {t("thankYouForPurchase")}
          </p>
          <div className="flex items-center justify-center space-x-2 text-xs md:text-sm text-muted-foreground">
            <Calendar className="w-3 h-3 md:w-4 md:h-4" />
            <span>
              {t("orderPlacedOn")} {formatDate(order.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {thankYou}

      {reorder}

      {/* Order Summary Card */}

      <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 border-primary/20 bg-primary/5">
        <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-primary/20">
          <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
            {t("orderSummary")}
          </CardTitle>
        </div>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="space-y-2 md:space-y-3">
              <div className="flex justify-between">
                <span className="text-xs md:text-sm font-medium text-muted-foreground">
                  {t("orderNumber")}:
                </span>
                <span className="text-xs md:text-sm font-mono font-bold text-foreground">
                  {order.orderNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs md:text-sm font-medium text-muted-foreground">
                  {t("status")}:
                </span>
                <Badge
                  variant="outline"
                  className={`text-xs ${getOrderStatusStyle(order.status).bg} ${getOrderStatusStyle(order.status).text} ${getOrderStatusStyle(order.status).border}`}
                >
                  {getStatusLabel(order.status)}
                </Badge>
              </div>
              {/* <div className="flex justify-between">
                <span className="text-xs md:text-sm font-medium text-muted-foreground">
                  Payment:
                </span>
                <Badge
                  variant="outline"
                  className={`text-xs ${getPaymentStatusStyle(order.paymentStatus).bg} ${getPaymentStatusStyle(order.paymentStatus).text} ${getPaymentStatusStyle(order.paymentStatus).border}`}
                >
                  {order.paymentStatus.charAt(0).toUpperCase() +
                    order.paymentStatus.slice(1)}
                </Badge>
              </div> */}
            </div>
            <div className="space-y-2 md:space-y-3">
              <div className="flex justify-between">
                <span className="text-xs md:text-sm font-medium text-muted-foreground">
                  {t("paymentMethod")}:
                </span>
                <span className="text-xs md:text-sm text-foreground">
                  {getPaymentMethodLabel(order.paymentMethod)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs md:text-sm font-medium text-muted-foreground">
                  {t("items")}:
                </span>
                <span className="text-xs md:text-sm text-foreground">
                  {summary.itemCount}{" "}
                  {summary.itemCount !== 1 ? t("items") : t("item")}
                </span>
              </div>
            </div>
          </div>

          {isCancelOrderEnabled(order.status) && (
            <div className="mt-4 pt-4 border-t border-primary/20 flex justify-end">
              <OrderCancelButton
                orderId={order.id}
                status={order.status}
                accessToken={accessToken}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {order.deposit && order.status !== "cancelled" && (
        <Card
          className={cn(
            "rounded-xl md:rounded-2xl border",
            order.deposit.status === "paid" ? "border-green-200 bg-green-50/60" : "border-amber-200 bg-amber-50/60",
          )}
        >
          <CardContent className="space-y-3 py-3 md:py-4 text-xs md:text-sm">
            <p className={cn("font-semibold", order.deposit.status === "paid" ? "text-green-800" : "text-amber-900")}>
              {tCheckout(`deposit.orderPage.${order.deposit.status}`)}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-gray-600">
                  {order.deposit.percent ? tCheckout("deposit.payNow", { percent: order.deposit.percent }) : tCheckout("deposit.payNowPlain")}
                </p>
                <p
                  className="text-sm md:text-base font-bold text-gray-900"
                  dangerouslySetInnerHTML={{ __html: formatPrice(order.deposit.amount, locale, "sm", currencyLabel) }}
                />
              </div>
              <div className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-gray-600">{tCheckout("deposit.onDelivery")}</p>
                <p
                  className="text-sm md:text-base font-bold text-gray-900"
                  dangerouslySetInnerHTML={{ __html: formatPrice(order.deposit.remainder, locale, "sm", currencyLabel) }}
                />
              </div>
            </div>
            {order.deposit.status === "awaiting" && (
              <Button asChild size="sm" className="w-full sm:w-auto">
                <Link href={`/cart/checkout/payment?orderId=${order.id}`} prefetch={false}>
                  {tCheckout("deposit.payDeposit")}
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {paymentVoucher}

      {isAwaitingManualVerification && (
        <Card className="rounded-xl md:rounded-2xl border border-amber-200 bg-amber-50/60">
          <CardContent className="space-y-3 py-3 md:py-4 text-xs md:text-sm text-amber-800">
            <p>{t("paymentAwaitingVerification")}</p>
            <OrderPaymentProof orderId={order.id} accessToken={accessToken} hasProof={order.hasPaymentProof} />
          </CardContent>
        </Card>
      )}

      {/* Order Status Tracking */}
      <OrderStatusTracker
        status={order.status}
        paymentMethod={order.paymentMethod}
        pickup={pickup !== null}
        digitalOnly={order.digitalOnly}
      />

      <DeliveryTimeline placedAt={order.createdAt} shipments={shipments} pickup={pickup !== null} />

      {shipments.length > 0 && shipments.some((s) => s.trackingNumber) && (
        <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
          <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
              <Truck className="h-4 w-4 md:h-5 md:w-5" /> {t("trackingInfo")}
            </CardTitle>
          </div>
          <CardContent className="space-y-3">
            {shipments.map((shipment, index) => (
              <div key={index} className="text-xs md:text-sm space-y-1">
                {shipment.carrier && (
                  <p>
                    <span className="font-medium text-muted-foreground">
                      {t("carrier")}:
                    </span>{" "}
                    {shipment.carrier}
                  </p>
                )}
                {shipment.trackingNumber && (
                  <p>
                    <span className="font-medium text-muted-foreground">
                      {t("trackingNumber")}:
                    </span>{" "}
                    {shipment.trackingNumber}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Order Items */}
      <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
        <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
          <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
            <Package className="h-4 w-4 md:h-5 md:w-5" /> {t("orderItems")}
          </CardTitle>
        </div>
        <CardContent>
          <OrderItemsList
            orderItems={orderItems}
            orderId={order.id}
            orderStatus={order.status}
            locale={locale}
            currency={order.currency}
            autoExpandReviewItemId={autoExpandReviewItemId}
          />

            {/* Invoice Breakdown */}
            <div className="mt-4 md:mt-6 pt-4 md:pt-6 border-t space-y-2 md:space-y-3">
              <div className="flex justify-between text-xs md:text-sm">
                <span className="text-muted-foreground">{t("subtotal")}:</span>
                <span
                  className="text-foreground font-medium"
                  dangerouslySetInnerHTML={{
                    __html: formatPrice(summary.subtotal, locale, "sm", currencyLabel),
                  }}
                />
              </div>

              {summary.shippingCost > 0 && (
                <div className="flex justify-between text-xs md:text-sm">
                  <span className="text-muted-foreground">{t("deliveryFee")}:</span>
                  <span
                    className="text-foreground font-medium"
                    dangerouslySetInnerHTML={{
                      __html: formatPrice(summary.shippingCost, locale, "sm", currencyLabel),
                    }}
                  />
                </div>
              )}

              {summary.tax > 0 && (
                <div className="flex justify-between text-xs md:text-sm">
                  <span className="text-muted-foreground">{t("tax")}:</span>
                  <span
                    className="text-foreground font-medium"
                    dangerouslySetInnerHTML={{
                      __html: formatPrice(summary.tax, locale, "sm", currencyLabel),
                    }}
                  />
                </div>
              )}

              {summary.discounts.length > 0
                ? summary.discounts.map((line, index) => (
                    <div
                      key={`${line.type}-${line.code ?? line.label}-${index}`}
                      className="flex justify-between text-xs md:text-sm"
                    >
                      <span className="text-muted-foreground">{orderDiscountLabel(line, tCheckout)}:</span>
                      <span
                        className="text-green-600 font-medium"
                        dangerouslySetInnerHTML={{
                          __html: `-${formatPrice(Number(line.amount), locale, "sm", currencyLabel)}`,
                        }}
                      />
                    </div>
                  ))
                : summary.discountAmount > 0 && (
                    <div className="flex justify-between text-xs md:text-sm">
                      <span className="text-muted-foreground">{t("discount")}:</span>
                      <span
                        className="text-green-600 font-medium"
                        dangerouslySetInnerHTML={{
                          __html: `-${formatPrice(summary.discountAmount, locale, "sm", currencyLabel)}`,
                        }}
                      />
                    </div>
                  )}

              {summary.paymentFee > 0 && (
                <div className="flex justify-between text-xs md:text-sm">
                  <span className="text-muted-foreground">
                    {summary.paymentFeePercent
                      ? tCheckout("onlinePaymentFee", { percent: summary.paymentFeePercent })
                      : tCheckout("onlinePaymentFeeNoRate")}
                    :
                  </span>
                  <span
                    className="text-foreground font-medium"
                    dangerouslySetInnerHTML={{
                      __html: formatPrice(summary.paymentFee, locale, "sm", currencyLabel),
                    }}
                  />
                </div>
              )}

              <div className="flex justify-between pt-2 md:pt-3 border-t">
                <span className="text-sm md:text-base font-semibold text-foreground">
                  {t("totalAmount")}:
                </span>
                <span
                  className="text-base md:text-lg font-bold text-foreground"
                  dangerouslySetInnerHTML={{
                    __html: formatPrice(summary.totalAmount, locale, "sm", currencyLabel),
                  }}
                />
              </div>
            </div>
        </CardContent>
      </Card>

      {order.status === "delivered" && storeSellers.length > 0 && (
        <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
          <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
              <Package className="h-4 w-4 md:h-5 md:w-5" /> {t("rateTheStore")}
            </CardTitle>
          </div>
          <CardContent className="space-y-4">
            {storeSellers.map((seller) => (
              <OrderStoreReviewCard
                key={seller.sellerId}
                orderId={order.id}
                seller={seller}
              />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Shipping & Billing Information */}
      {/* Shipping Address */}
      <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
        <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
          <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
            {order.digitalOnly ? <User className="h-4 w-4 md:h-5 md:w-5" /> : pickup ? <Store className="h-4 w-4 md:h-5 md:w-5" /> : <Truck className="h-4 w-4 md:h-5 md:w-5" />}{" "}
            {t(order.digitalOnly ? "yourDetails" : pickup ? "pickupPlace" : "shippingAddress")}
          </CardTitle>
        </div>
        <CardContent>
          <p className="text-xs md:text-sm font-medium text-foreground">
            {shippingAddress.fullName}
          </p>
          {!order.digitalOnly && (
            <>
              <p className="text-xs md:text-sm text-muted-foreground">
                {shippingAddress.addressLine1}
              </p>
              {shippingAddress.addressLine2 && (
                <p className="text-xs md:text-sm text-muted-foreground">
                  {shippingAddress.addressLine2}
                </p>
              )}
              <p className="text-xs md:text-sm text-muted-foreground">
                {pickup ? shippingAddress.city : `${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.postalCode}`}
              </p>
              <p className="text-xs md:text-sm text-muted-foreground">
                {shippingAddress.country}
              </p>
            </>
          )}
          {shippingAddress.phone && (
            <p className="text-xs md:text-sm text-muted-foreground">
              {t("phone")}: {shippingAddress.phone}
            </p>
          )}
          {pickup?.note && (
            <p dir="auto" className="mt-2 text-xs md:text-sm break-words text-foreground">{pickup.note}</p>
          )}
        </CardContent>
      </Card>

      {/* Billing Address */}
      {/* {billingAddress && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <CreditCard className="w-5 h-5 text-purple-600" />
                <span>Billing Address</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="font-medium text-foreground">
                {billingAddress.fullName}
              </p>
              <p className="text-muted-foreground">{billingAddress.addressLine1}</p>
              {billingAddress.addressLine2 && (
                <p className="text-muted-foreground">{billingAddress.addressLine2}</p>
              )}
              <p className="text-muted-foreground">
                {billingAddress.city}, {billingAddress.state}{" "}
                {billingAddress.postalCode}
              </p>
              <p className="text-muted-foreground">{billingAddress.country}</p>
            </CardContent>
          </Card>
        )} */}

      {/* Gift Message */}
      {order.isGift && order.giftMessage && (
        <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
          <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
              <span className="text-base md:text-xl">🎁</span>{" "}
              {t("giftMessage")}
            </CardTitle>
          </div>
          <CardContent>
            <p className="text-xs md:text-sm text-foreground italic">
              "{order.giftMessage}"
            </p>
          </CardContent>
        </Card>
      )}

      {/* The store's own checkout fields (F-194) */}
      {answers.length > 0 && (
        <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
          <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
            <CardTitle className="text-sm md:text-xl font-bold text-foreground">{t("yourAnswers")}</CardTitle>
          </div>
          <CardContent>
            <dl className="grid gap-3 text-xs md:text-sm">
              {answers.map((answer) => (
                <div key={answer.key} className="min-w-0">
                  <dt dir="auto" className="break-words text-muted-foreground">{answer.label}</dt>
                  <dd dir="auto" className="whitespace-pre-wrap break-words font-medium text-foreground">{answer.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Order Notes */}
      {order.notes && (
        <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
          <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
              <span className="text-base md:text-xl">📝</span> {t("orderNotes")}
            </CardTitle>
          </div>
          <CardContent className="p-4 md:p-6">
            <p className="text-xs md:text-sm text-muted-foreground">{order.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Delivery Information */}
      {/* <Card className="border-indigo-200 bg-indigo-50/50">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2 text-indigo-800">
            <Clock className="w-5 h-5" />
            <span>Delivery Information</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                <Truck className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <p className="font-medium text-indigo-900">
                  Estimated Delivery
                </p>
                <p className="text-sm text-indigo-700">
                  {getEstimatedDeliveryDate(order.createdAt)}
                </p>
              </div>
            </div>
            <Separator className="bg-indigo-200" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="text-center">
                <div className="font-medium text-indigo-900">Processing</div>
                <div className="text-indigo-700">1-2 business days</div>
              </div>
              <div className="text-center">
                <div className="font-medium text-indigo-900">Shipping</div>
                <div className="text-indigo-700">3-5 business days</div>
              </div>
              <div className="text-center">
                <div className="font-medium text-indigo-900">Total</div>
                <div className="text-indigo-700">4-7 business days</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card> */}

      {/* Next Steps */}
      <Card className="rounded-xl md:rounded-2xl border overflow-hidden pt-0 bg-background">
        <div className="bg-primary/5 px-4 md:px-6 py-3 md:py-5 border-b border-border">
          <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-foreground">
            <ArrowRight className="w-4 h-4 md:w-5 md:h-5" />
            {t("whatsNext")}
          </CardTitle>
        </div>
        <CardContent>
          <div className="space-y-2 md:space-y-3">
            {nextSteps.map((step, index) => (
              <div key={step.title} className="flex items-start space-x-2 md:space-x-3">
                <div className="w-5 h-5 md:w-6 md:h-6 bg-primary/10 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-primary text-xs font-bold">{index + 1}</span>
                </div>
                <div>
                  <p className="text-xs md:text-sm font-medium text-foreground">{step.title}</p>
                  <p className="text-xs md:text-sm text-muted-foreground">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Security & Support */}
      {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-green-800">
              <Shield className="w-5 h-5" />
              <span>Secure Transaction</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-green-700">
              Your payment information is encrypted and secure. We use
              industry-standard security measures to protect your data.
            </p>
          </CardContent>
        </Card>

        <Card className="border-purple-200 bg-purple-50/50">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-purple-800">
              <RefreshCw className="w-5 h-5" />
              <span>Easy Returns</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-purple-700">
              {isOrderEligibleForReturn(order.createdAt)
                ? "You have 14 days from purchase to cancel or return items if needed."
                : "Return period has expired for this order."}
            </p>
          </CardContent>
        </Card>
      </div> */}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 md:gap-4 justify-center pt-4 md:pt-6">
        <Button
          asChild
          variant="default"
          size="lg"
          className="h-10 md:h-12 text-xs md:text-base"
        >
          <Link href="/profile/orders">
            <Package className="w-3 h-3 md:w-4 md:h-4 mr-2" />
            {t("viewAllOrders")}
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-10 md:h-12 text-xs md:text-base"
        >
          <Link href="/products">
            <ArrowRight className="w-3 h-3 md:w-4 md:h-4 mr-2" />
            {t("continueShopping")}
          </Link>
        </Button>
      </div>

      {/* Support Information */}
      {supportHref && (
      <div className="text-center py-6 md:py-8 border-t">
        <p className="text-xs md:text-sm text-muted-foreground mb-2 md:mb-3">
          {t("needHelpWithOrder")}
        </p>
        <div className="flex justify-center">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="flex items-center gap-2 text-xs md:text-sm"
          >
            <Link
              href={supportHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("chatWithUs")}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 32 32"
                fill="currentColor"
                className="w-6 h-6 md:w-8 md:h-8 text-green-600"
              >
                <path d="M16 2C8.28 2 2 8.28 2 16c0 2.63.68 5.21 1.97 7.47L2 30l6.77-1.76A13.87 13.87 0 0 0 16 30c7.72 0 14-6.28 14-14S23.72 2 16 2zm0 25.77c-2.35 0-4.66-.65-6.65-1.88l-.48-.29-4.03 1.05 1.08-3.93-.31-.51A11.8 11.8 0 0 1 4.21 16c0-6.51 5.29-11.79 11.79-11.79 6.51 0 11.79 5.28 11.79 11.79S22.51 27.77 16 27.77zm6.41-8.76c-.35-.18-2.04-1.01-2.35-1.13-.31-.12-.53-.18-.75.18-.22.35-.86 1.13-1.05 1.36-.19.22-.39.26-.74.09-.35-.18-1.48-.54-2.83-1.72-1.05-.94-1.76-2.1-1.97-2.45-.21-.35-.02-.53.16-.7.16-.16.35-.39.52-.58.18-.18.24-.31.35-.53.12-.22.06-.41-.03-.59-.09-.18-.75-1.81-1.03-2.49-.27-.65-.55-.56-.74-.57l-.63-.01c-.22 0-.58.08-.88.39-.3.3-1.15 1.12-1.15 2.72 0 1.59 1.17 3.14 1.33 3.36.16.22 2.3 3.52 5.57 4.79.78.34 1.39.55 1.87.7.79.25 1.5.22 2.07.14.63-.09 2.04-.83 2.33-1.63.29-.8.29-1.48.2-1.62-.09-.13-.32-.21-.67-.38z" />
              </svg>
              {t("chatWithUs")}
            </Link>
          </Button>
        </div>
      </div>
      )}
    </div>
  );
}
