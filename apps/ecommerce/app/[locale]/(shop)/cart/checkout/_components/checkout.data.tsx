"use client";
import { Fragment, useTransition, useEffect, useState, useMemo, useCallback } from "react";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/navigation";
import {
  Card,
  CardContent,
  CardTitle,
} from "@workspace/ui/components/card";
import { Form, FormField } from "@workspace/ui/components/form";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "@workspace/ui/components/field";
import {
  RadioGroup,
  RadioGroupItem,
} from "@workspace/ui/components/radio-group";
import { useForm } from "react-hook-form";
import {
  CheckoutFormData,
  checkoutFormDefaults,
  createCheckoutFormSchema,
} from "./checkout-form.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { parseOptionalOrderEmail } from "@workspace/lib/orders/notification-email";
import { createOrder } from "@/actions/order";
import { recalculateCheckoutSummary } from "@/actions/checkout";
import { saveCheckoutLead } from "@/actions/checkout-lead";
import { trackStoreLead } from "@/components/meta/meta-lead.client";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { cartMinOrderIssues } from "@/lib/cart-min-order.lib";
import { updateCartItem } from "@/actions/cart";
import { SimpleCheckoutForm } from "./simple-checkout-form.client";
import { useCheckoutAddress, type CheckoutCountries, type SavedCheckoutAddress } from "./use-checkout-address.client";
import { isAddressInCountries } from "@workspace/lib/shipping/store-quote";
import { CreditCard, ArrowLeft, Banknote, Info } from "lucide-react";
import { OrderSummary } from "@/components/order-summary";
import { customerTallabyPayFee } from "@workspace/lib/tallaby-pay";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import type { CheckoutSummary } from "@/lib/coupon-utils";
import { useCart } from "@/providers/cart-provider";
import { formatPriceMarked, formatPricePlain } from "@workspace/lib";
import { PriceText } from "@/components/storefront/price-text";
import {
  getPaymentGroupForMethod,
  isCodEligibleForShipping,
  isWalletEligibleForTotal,
  isWalletPartialPaymentMethod,
  toWalletPartialPaymentMethod,
} from "@workspace/lib/orders/payment";
import {
  ALL_MANUAL_PAYMENT_METHODS,
  MANUAL_PAYMENT_METHODS,
  DEFAULT_MANUAL_PAYMENT_METHOD,
  isManualPaymentMethod,
} from "@/lib/manual-payment-methods";
import { cartHasDigitalProduct, cartIsDigitalOnly, type StorefrontCheckoutPayments } from "@workspace/lib/payments/store-methods";
import { depositAppliesTo, splitDeposit } from "@workspace/lib/orders/cod-deposit";
import {
  CHECKOUT_FORM_DEFAULTS,
  CHECKOUT_NOTES_MAX,
  checkoutFieldGroups,
  isDefaultCheckoutForm,
  type CheckoutFormItem,
  type StoreCheckoutForm,
} from "@workspace/lib/stores/checkout-form";
import { checkoutAddressRules, type StoreCheckoutPage } from "@workspace/lib/stores/checkout-page";
import type { DeliveryMethod, PickupPlace } from "@workspace/lib/stores/fulfillment-options";
import { checkCheckoutAnswers, type CheckoutAnswerError } from "@workspace/lib/orders/checkout-answers";
import { parseCheckoutContact } from "@workspace/lib/shipping/checkout-address";
import { EGYPT } from "@workspace/lib/places";
import { FulfillmentChoice } from "./fulfillment-choice.client";
import { OrderEmailField } from "./order-email-field.client";
import { StoreAnswerField, StoreFieldLabel, withStoreFieldHint, type StoreCheckoutAnswers } from "./store-answer-field.client";
import { CheckoutDownsell } from "./checkout-downsell.client";
import { checkMinOrder, itemsSubtotalPiastres, type StoreMinOrder } from "@workspace/lib/stores/min-order";
import { useCurrencyLabel } from "@/lib/currency-label.client";

/** Card brands beside "Pay by card" (120×80 card artwork in public/icons/payments). */
const CARD_LOGOS = [
  { src: "/icons/payments/visa.svg", alt: "Visa", card: true },
  { src: "/icons/payments/mastercard.svg", alt: "Mastercard", card: true },
  { src: "/icons/payments/meeza.svg", alt: "Meeza", card: true },
];

/** Tallaby Pay (F-100): the Tallaby mark first, then the cards it takes. */
const TALLABY_PAY_LOGOS = [{ src: "/logo-mark.png", alt: "Tallaby Pay" }, ...CARD_LOGOS];

/** A store website's checkout settings (F-194); null on the marketplace. */
type StoreCheckout = {
  form: StoreCheckoutForm;
  page: StoreCheckoutPage;
  digital: boolean;
  deliveryMethods: DeliveryMethod[];
  pickupPlaces: PickupPlace[];
};

export const CheckoutData = ({
  checkoutData,
  addresses: initialAddresses = [],
  defaultAddress: initialDefaultAddress = null,
  isLoggedIn = false,
  onPage,
}: {
  checkoutData: any;
  /** Drawn on a product page (F-128b): one column, no way back to the cart, and `onEmpty` when the last item is removed. */
  onPage?: { onEmpty: () => void };
  addresses?: any[];
  defaultAddress?: any;
  isLoggedIn?: boolean;
}) => {
  const { cart, summary: initialSummary } = checkoutData;
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { refreshCart } = useCart();
  const [summary, setSummary] = useState<CheckoutSummary>({
    ...initialSummary,
    discountAmount: initialSummary.discountAmount ?? 0,
    shippingDiscount: initialSummary.shippingDiscount ?? 0,
    totalAfterDiscount:
      initialSummary.totalAfterDiscount ??
      Math.max(
        0,
        (initialSummary.total ?? 0) - (initialSummary.shippingDiscount ?? 0),
      ),
    appliedCoupon: initialSummary.appliedCoupon ?? null,
  });
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    name: string;
    discountType: string;
    discountValue?: string | number;
  } | null>(initialSummary.appliedCoupon ?? null);
  const [isRecalculatingShipping, setIsRecalculatingShipping] = useState(false);

  // A store selling abroad: only addresses in the countries it offers apply.
  const addressCountries: CheckoutCountries = checkoutData.addressCountries ?? null;
  const usableAddresses: any[] = addressCountries
    ? initialAddresses.filter((a) => isAddressInCountries(a, addressCountries.options))
    : initialAddresses;
  const usableDefault = addressCountries
    ? (usableAddresses.find((a) => a.isDefault) ?? null)
    : initialDefaultAddress;
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>(usableAddresses);
  const [cartLines, setCartLines] = useState<any[]>(cart?.cartItems ?? []);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  // Only digital products: no address and no shipping. Any digital product: its file goes to the
  // email, so it is required (F-108f). Read from the lines on screen; createOrder decides again.
  const digitalOnly = cartIsDigitalOnly(cartLines);
  const hasDigital = cartHasDigitalProduct(cartLines);
  const offeredEmail: { lastEmail: string | null; required: boolean; digitalOnly: boolean } | null = checkoutData.orderEmail ?? null;
  const orderEmailField = offeredEmail && (hasDigital || !offeredEmail.digitalOnly) ? offeredEmail : null;
  const emailRequired = hasDigital || orderEmailField?.required === true;
  const [orderEmail, setOrderEmail] = useState<string>(orderEmailField?.lastEmail ?? "");
  const [orderEmailInvalid, setOrderEmailInvalid] = useState(false);
  // Bumped when the saved address or the cart changes, to price the order again.
  const [priceRevision, setPriceRevision] = useState(0);

  // The default address fills the form, else the newest one saved.
  const activeAddress: SavedCheckoutAddress | null =
    usableDefault || usableAddresses[0] || null;

  const t = useTranslations("checkout");
  const tf = useTranslations("storeCheckoutForm");
  const tToast = useTranslations("toast");
  const locale = useLocale();
  const currencyLabel = useCurrencyLabel();

  const checkoutFormSchema = useMemo(
    () => createCheckoutFormSchema((key: string) => t(key as any)),
    [t]
  );

  // Storefront: only the store's enabled methods (Store settings › Payment
  // methods); null on the marketplace, which offers everything.
  const storePayments: StorefrontCheckoutPayments | null =
    checkoutData.storePayments ?? null;
  // A cart with a digital product takes no cash on delivery (F-108b); the server
  // already left it out of a store's methods and refuses it on the order.
  const digitalNoCod = checkoutData.digitalNoCod === true;
  const codAllowed =
    !digitalNoCod && (!storePayments || storePayments.methods.includes("cash_on_delivery"));
  const manualMethods = useMemo(
    () =>
      storePayments
        ? ALL_MANUAL_PAYMENT_METHODS.filter((m) =>
            (storePayments.methods as string[]).includes(m.value),
          )
        : MANUAL_PAYMENT_METHODS,
    [storePayments],
  );
  // The seller's default (Store settings › Payment methods), while the store offers it.
  const sellerDefault = storePayments?.defaultMethod ?? null;
  const defaultManualMethod: string = storePayments
    ? (manualMethods.find((m) => m.value === sellerDefault)?.value ?? manualMethods[0]?.value ?? "")
    : DEFAULT_MANUAL_PAYMENT_METHOD;
  // What to fall back to when cash on delivery can't be used: a transfer, else the card.
  const nonCodFallback: string =
    defaultManualMethod || (checkoutData.onlineCardPaymentEnabled ? "online_payment" : "");

  // Storefront: the store's checkout form (F-25a, F-194). The marketplace, and
  // a store that changed nothing, show the default fields.
  const storeCheckout: StoreCheckout | null = checkoutData.storeCheckout ?? null;
  const checkoutForm = storeCheckout?.form ?? CHECKOUT_FORM_DEFAULTS;
  const customForm = !isDefaultCheckoutForm(checkoutForm);
  const fieldGroups = useMemo(() => checkoutFieldGroups(checkoutForm), [checkoutForm]);
  // A store that hides the email still asks for it, after the phone, when a digital file goes there.
  const asksHiddenEmail = orderEmailField?.digitalOnly === true;
  const mainFields = useMemo(() => {
    const email = checkoutForm.items.find((item) => item.key === "email");
    if (!asksHiddenEmail || !email || [...fieldGroups.main, ...fieldGroups.afterPayment].some((item) => item.key === "email")) return fieldGroups.main;
    return fieldGroups.main.flatMap((item) => (item.key === "phone" ? [item, email] : [item]));
  }, [asksHiddenEmail, checkoutForm, fieldGroups]);
  const [checkoutAnswers, setCheckoutAnswers] = useState<StoreCheckoutAnswers>({});
  const [answerError, setAnswerError] = useState<{ key: string; error: CheckoutAnswerError } | null>(null);

  // Delivered, or collected from one of the store's places. Nothing to hand over when every item is digital.
  const deliveryMethods = storeCheckout?.deliveryMethods ?? ["delivery"];
  const pickupPlaces = storeCheckout?.pickupPlaces ?? [];
  const [chosenMethod, setChosenMethod] = useState<DeliveryMethod>(deliveryMethods[0] ?? "delivery");
  const [pickupPlaceId, setPickupPlaceId] = useState(pickupPlaces[0]?.id ?? "");
  const isDigital = (line: any) => line.product?.productType === "digital";
  const hasPhysical = cartLines.some((line) => !isDigital(line));
  const isPickup = hasPhysical && chosenMethod === "pickup";
  const phoneCountry = addressCountries?.default ?? EGYPT;
  // What the store switched off; the order refuses the same.
  const unavailable =
    storeCheckout && !storeCheckout.digital && cartLines.some(isDigital)
      ? t("digitalUnavailable")
      : storeCheckout && hasPhysical && deliveryMethods.length === 0
        ? t("deliveryUnavailable")
        : null;

  const form = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutFormSchema),
    mode: "onChange",
    defaultValues: {
      ...checkoutFormDefaults,
      shippingAddressId: activeAddress?.id || "",
      paymentMethod: sellerDefault ?? (codAllowed ? "cash_on_delivery" : nonCodFallback),
      couponCode: initialSummary.appliedCoupon?.code ?? "",
    },
  });

  const savedAddressId = form.watch("shippingAddressId");
  const shippingAddressId = digitalOnly ? "" : savedAddressId;
  const paymentMethod = form.watch("paymentMethod");

  const address = useCheckoutAddress({
    initial: activeAddress,
    countries: addressCountries,
    rules: storeCheckout ? checkoutAddressRules(checkoutForm, storeCheckout.page) : null,
    paused: isPickup || digitalOnly,
    prefill: { fullName: checkoutData.customer?.fullName, phone: checkoutData.customer?.phone },
    onSaved: (saved) => {
      form.setValue("shippingAddressId", saved.id, { shouldDirty: true });
      setSavedAddresses((list) => {
        const current = list.find((a) => a.id === saved.id);
        const merged = { ...current, ...saved, addressLine2: saved.addressLine2 ?? null };
        return current ? list.map((a) => (a.id === saved.id ? merged : a)) : [merged, ...list];
      });
      setPriceRevision((n) => n + 1);
    },
    onCleared: () => {
      form.setValue("shippingAddressId", "", { shouldDirty: true });
      setPriceRevision((n) => n + 1);
    },
  });

  // Store websites: once there is a shipping address, save it as a missed
  // order lead (F-03) so the seller can follow up if no order is placed.
  // The server takes the store from the host and the cart from the session.
  // A valid email typed so far goes with it, for the store's email reminder (F-158).
  const isStorefront = Boolean(storePayments);
  const typedEmail = orderEmailField ? parseOptionalOrderEmail(orderEmail) : null;
  const leadEmail = typedEmail?.ok ? typedEmail.email : null;
  useEffect(() => {
    if (!isStorefront || !shippingAddressId || isPickup) return;
    const timer = setTimeout(() => {
      void saveCheckoutLead({ addressId: shippingAddressId, email: leadEmail }).then(trackStoreLead, () => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [isStorefront, isPickup, shippingAddressId, priceRevision, leadEmail]);

  // Store websites: the seller's zones may not cover the chosen address.
  const storeShipping = summary.storeShipping ?? null;
  const shippingRefusal =
    storeShipping?.kind === "not_covered"
      ? t("notDeliveredHere")
      : storeShipping?.kind === "outside_egypt"
        ? t("egyptOnly")
        : null;
  const isZoneShipping = storeShipping?.kind === "zone";
  // A store rule charges cash on delivery differently (F-150): the summary is
  // re-quoted with the picked method. Without such a rule the method is not sent.
  const quoteMethod = storeShipping?.codRule ? paymentMethod || undefined : undefined;
  const isForeignCurrency = (checkoutData.currency ?? "EGP") !== "EGP";

  // Store websites: the store's minimum order (F-13b), on the items subtotal
  // before shipping and coupons, in piastres (createOrder checks it again).
  const minOrderCheck = checkMinOrder(
    (checkoutData.storeMinOrder as StoreMinOrder | null | undefined) ?? null,
    itemsSubtotalPiastres(cartLines),
  );
  const minOrderMessage = minOrderCheck.ok
    ? null
    : t("minOrderAddMore", {
        amount: formatPriceMarked(minOrderCheck.shortPiastres / 100, locale, currencyLabel),
        minimum: formatPriceMarked(minOrderCheck.minimumPiastres / 100, locale, currencyLabel),
      });

  // The address is checked and saved when the button is pressed, so its errors show then.
  // The same check as `noMethodInCurrency` below, before the shipping rules are worked out.
  // Only a store that offers nothing but cash on delivery is stuck when COD can't be used.
  const offersOtherThanCod = Boolean(storePayments?.methods.some((m) => m !== "cash_on_delivery"));
  const noMethodInCurrencyEarly = !offersOtherThanCod && (!codAllowed || (isZoneShipping && storeShipping?.codEnabled !== true));
  // Under a product's minimum (0151): named here, and refused again by the order.
  const minOrderIssues = cartMinOrderIssues(cartLines, checkoutData.crossSellLineIds ?? []);
  const canPlaceOrder = Boolean(
    paymentMethod?.trim() && !unavailable && !shippingRefusal && minOrderCheck.ok && minOrderIssues.length === 0 && !busyItemId && (!isForeignCurrency || !noMethodInCurrencyEarly)
  );

  useEffect(() => {
    const addressId = shippingAddressId;
    if (!addressId && priceRevision === 0 && !isPickup) {
      setSummary((prev) => {
        const billedShipping = 0;
        const total = prev.subtotal + prev.tax + billedShipping;
        const totalAfterDiscount = Math.max(
          0,
          total - (prev.discountAmount ?? 0),
        );

        return {
          ...prev,
          shippingCost: null,
          shippingDiscount: 0,
          total,
          totalAfterDiscount,
          storeShipping: null,
        };
      });
      return;
    }

    let cancelled = false;

    const recalculateSummary = async () => {
      setIsRecalculatingShipping(true);

      try {
        const result = await recalculateCheckoutSummary({
          shippingAddressId: addressId,
          couponCode: appliedCoupon?.code,
          paymentMethod: quoteMethod,
          pickup: isPickup,
        });

        if (cancelled || !result.success || !result.data?.summary) {
          return;
        }

        setSummary(result.data.summary);

        if (result.data.summary.appliedCoupon) {
          setAppliedCoupon(result.data.summary.appliedCoupon);
          form.setValue("couponCode", result.data.summary.appliedCoupon.code);
        } else if (appliedCoupon?.code) {
          // A changed count can take the order out of the coupon's rules.
          setAppliedCoupon(null);
          form.setValue("couponCode", "");
          toast.info(t("simpleForm.couponRemoved"));
        }
      } catch (error) {
        console.error("Failed to recalculate shipping:", error);
      } finally {
        if (!cancelled) {
          setIsRecalculatingShipping(false);
        }
      }
    };

    void recalculateSummary();

    return () => {
      cancelled = true;
    };
  }, [shippingAddressId, priceRevision, appliedCoupon?.code, quoteMethod, isPickup, form, t]);

  const billedShipping = Math.max(
    0,
    (summary.shippingCost ?? 0) - (summary.shippingDiscount ?? 0),
  );
  // A seller zone decides COD itself; the 90 EGP cap is a Tallaby-rider rule.
  const isCodEligibleShipping = isZoneShipping
    ? storeShipping?.codEnabled === true
    : isCodEligibleForShipping(
        summary.shippingCost == null ? null : billedShipping,
      );
  const isCodWithinStoreMax =
    storePayments?.codMaxOrder == null ||
    (summary.totalAfterDiscount ?? summary.total) <= storePayments.codMaxOrder;
  const isCodEligible = isCodEligibleShipping && isCodWithinStoreMax;
  // In another currency the store's own methods pay (card gateway, transfers); stuck only with COD alone and unusable.
  const noMethodInCurrency = isForeignCurrency && !offersOtherThanCod && (!codAllowed || !isCodEligible);

  // Cash on delivery with a deposit (ROADMAP.md F-21): shown under the total and
  // on the option, when the store's where / from-total rules match this address
  // and total. The server works it out again from its own address and total.
  const offeredDeposit = storePayments?.deposit ?? null;
  const depositTotal = summary.totalAfterDiscount ?? summary.total ?? 0;
  const codDeposit =
    offeredDeposit &&
    depositAppliesTo(offeredDeposit, { place: summary.addressPlace ?? null, totalPiastres: Math.round(depositTotal * 100) })
      ? offeredDeposit
      : null;
  const depositRows = useMemo(() => {
    if (!codDeposit || paymentMethod !== "cash_on_delivery") return null;
    const split = splitDeposit(summary.totalAfterDiscount ?? summary.total ?? 0, codDeposit);
    return split.depositPiastres > 0
      ? { amount: split.depositPiastres / 100, remainder: split.remainderPiastres / 100, percent: codDeposit.percent ?? null }
      : null;
  }, [codDeposit, paymentMethod, summary.totalAfterDiscount, summary.total]);

  // Tallaby Pay with the customer paying its fee (ROADMAP.md F-100j): a summary
  // row while Tallaby Pay is selected, at the live rate. Display only: the server
  // recomputes the fee from its own total and rate when the order is placed.
  const onlineFeeBps = storePayments?.onlinePaymentFee?.feeBps ?? null;
  const onlinePaymentFee = useMemo(() => {
    if (onlineFeeBps == null || paymentMethod !== "online_payment") return null;
    const basePiastres = Math.max(0, Math.round((summary.totalAfterDiscount ?? summary.total ?? 0) * 100));
    return {
      amount: customerTallabyPayFee(basePiastres, onlineFeeBps).feePiastres / 100,
      percent: (onlineFeeBps / 100).toLocaleString("en", { maximumFractionDigits: 2 }),
    };
  }, [onlineFeeBps, paymentMethod, summary.totalAfterDiscount, summary.total]);

  const walletAvailableBalance =
    checkoutData.walletAvailableBalance != null
      ? Number(checkoutData.walletAvailableBalance)
      : null;
  const hasWallet = walletAvailableBalance != null && walletAvailableBalance > 0;
  const isWalletEligible = isWalletEligibleForTotal(
    walletAvailableBalance,
    summary.totalAfterDiscount ?? summary.total
  );

  useEffect(() => {
    if (!isCodEligible && form.getValues("paymentMethod") === "cash_on_delivery") {
      form.setValue("paymentMethod", nonCodFallback, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }, [isCodEligible, nonCodFallback, form]);

  useEffect(() => {
    const current = form.getValues("paymentMethod");
    if (current === "wallet" && !isWalletEligible && hasWallet) {
      form.setValue(
        "paymentMethod",
        toWalletPartialPaymentMethod(DEFAULT_MANUAL_PAYMENT_METHOD),
        { shouldValidate: true, shouldDirty: true },
      );
      return;
    }
    if (isWalletPartialPaymentMethod(current) && isWalletEligible) {
      form.setValue("paymentMethod", "wallet", {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }, [isWalletEligible, hasWallet, form]);

  const onlineTallabyPay = Boolean(checkoutData.onlinePaymentTallabyPay);
  const onlineCardPaymentEnabled = Boolean(
    checkoutData.onlineCardPaymentEnabled,
  );

  useEffect(() => {
    if (
      !onlineCardPaymentEnabled &&
      form.getValues("paymentMethod") === "online_payment"
    ) {
      form.setValue("paymentMethod", DEFAULT_MANUAL_PAYMENT_METHOD, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }, [onlineCardPaymentEnabled, form]);

  const walletBalanceLabel =
    walletAvailableBalance != null
      ? formatPricePlain(walletAvailableBalance, locale)
      : "";

  const paymentGroups = useMemo(() => {
    const groups: {
      id: string;
      value: string;
      title: string;
      description: string;
      enabled: boolean;
      disabledLabel?: string;
      /** Brand logos beside the title: card brands, or the store's transfer methods. */
      logos?: { src: string; alt: string; card?: boolean }[];
      cash?: boolean;
    }[] = [
      ...(codAllowed
        ? [
            {
              id: "cash_on_delivery",
              value: "cash_on_delivery",
              title: t(isPickup ? "fulfillment.payTitle" : "cashOnDelivery"),
              description: [
                storePayments?.codNote || t(isPickup ? "fulfillment.payDescription" : "cashOnDeliveryDescription"),
                codDeposit
                  ? codDeposit.amount != null
                    ? t("deposit.codOptionNoteAmount", { amount: formatPricePlain(codDeposit.amount, locale, currencyLabel) })
                    : t("deposit.codOptionNote", { percent: codDeposit.percent })
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
              enabled: isCodEligible,
              disabledLabel: !isCodEligibleShipping
                ? isZoneShipping
                  ? t("zoneNoCod")
                  : t("codUnavailableHighShipping")
                : !isCodWithinStoreMax
                  ? t("codUnavailableAboveMax")
                  : undefined,
              cash: true,
            },
          ]
        : []),
      ...(onlineCardPaymentEnabled
        ? [
            {
              id: "online_payment",
              value: "online_payment",
              title: onlineTallabyPay ? t("payWithTallabyPay") : t("payByCard"),
              description: onlineTallabyPay ? t("payWithTallabyPayDescription") : t("payByCardDescription"),
              enabled: true,
              logos: onlineTallabyPay ? TALLABY_PAY_LOGOS : CARD_LOGOS,
            },
          ]
        : []),
      ...(manualMethods.length > 0
        ? [
            {
              id: "online_manual",
              value: "online_manual",
              title: t("onlinePayment"),
              description: storePayments
                ? manualMethods.map((m) => t(m.titleKey as any)).join(" · ")
                : t("onlinePaymentDescription"),
              enabled: true,
              logos: manualMethods.map((m) => ({ src: m.logo, alt: t(m.titleKey as any) })),
            },
          ]
        : []),
    ];

    if (hasWallet) {
      groups.push({
        id: "wallet",
        value: "wallet",
        title: t("walletBalance"),
        description: isWalletEligible
          ? t("walletBalanceDescription")
          : t("walletPartialPaymentDescription", { amount: walletBalanceLabel }),
        enabled: true,
      });
    }

    return groups;
  }, [
    codDeposit,
    locale,
    currencyLabel,
    onlineCardPaymentEnabled,
    onlineTallabyPay,
    codAllowed,
    isPickup,
    isCodEligible,
    isCodEligibleShipping,
    isCodWithinStoreMax,
    isZoneShipping,
    storePayments,
    manualMethods,
    hasWallet,
    isWalletEligible,
    walletBalanceLabel,
    t,
  ]);

  const selectedGroup = getPaymentGroupForMethod(paymentMethod);

  const handleGroupChange = (group: string) => {
    if (group === "online_manual") {
      form.setValue("paymentMethod", defaultManualMethod, {
        shouldValidate: true,
        shouldDirty: true,
      });
      return;
    }

    if (group === "wallet") {
      form.setValue(
        "paymentMethod",
        isWalletEligible
          ? "wallet"
          : toWalletPartialPaymentMethod(DEFAULT_MANUAL_PAYMENT_METHOD),
        { shouldValidate: true, shouldDirty: true },
      );
      return;
    }

    form.setValue("paymentMethod", group, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleSubmit = (data: CheckoutFormData) => {
    // The same checks the server runs, for an instant message; every problem shows at once.
    const emailInvalid = Boolean(orderEmailField && (!parseOptionalOrderEmail(orderEmail).ok || (emailRequired && !orderEmail.trim())));
    setOrderEmailInvalid(emailInvalid);
    const answered = checkCheckoutAnswers(checkoutForm, { values: checkoutAnswers, notes: data.notes });
    setAnswerError(answered.ok ? null : { key: answered.key, error: answered.error });
    // Nothing is delivered: who the customer is, and no address.
    const contact =
      isPickup || digitalOnly
        ? parseCheckoutContact(address.values, { anyPhone: storeCheckout?.page.allPhoneCodes }, digitalOnly ? address.values.country : phoneCountry)
        : null;
    if (contact && !contact.ok) address.showErrors(contact.errors);
    if (emailInvalid || !answered.ok || (contact && !contact.ok)) {
      // Checks the address too, so its errors show with the others.
      if (!contact) void address.ensureSaved();
      toast.error(t(contact ? "simpleForm.fixContact" : "simpleForm.fixForm"));
      return;
    }
    startTransition(async () => {
      try {
        // The address goes in first; everything after this works from its row.
        const addressId = contact ? undefined : await address.ensureSaved();
        if (!contact && !addressId) {
          toast.error(t("simpleForm.fixForm"));
          return;
        }
        const result = await createOrder({
          cartId: cart.id,
          shippingAddressId: addressId ?? undefined,
          billingAddressId: addressId ?? undefined,
          ...(contact?.ok && isPickup && { pickup: { placeId: pickupPlaceId, ...contact.value } }),
          ...(contact?.ok && digitalOnly && { contact: { ...contact.value, country: address.values.country } }),
          paymentMethod: data.paymentMethod,
          couponCode: data.couponCode,
          notes: data.notes,
          isGift: data.isGift,
          giftMessage: data.giftMessage,
          ...(customForm && { checkoutAnswers }),
          ...(orderEmailField && { notificationEmail: orderEmail }),
        });

        if (result.success) {
          toast.success(tToast("orderPlacedSuccessfully"));
          await refreshCart();
          router.refresh();

          // A COD order with a deposit (F-21) goes straight to paying the deposit.
          const orderDeposit = (result.data?.order as { depositStatus?: string | null } | undefined)?.depositStatus;
          if (
            orderDeposit === "awaiting" ||
            data.paymentMethod === "online_payment" ||
            isManualPaymentMethod(data.paymentMethod) ||
            isWalletPartialPaymentMethod(data.paymentMethod)
          ) {
            router.push(`/cart/checkout/payment?orderId=${result.data?.order?.id}`);
            return;
          }

          router.push(result.data?.orderPagePath ?? `/orders/${result.data?.order?.id}`);
        } else {
          toast.error(result.error || tToast("failedToPlaceOrder"));
        }
      } catch (error) {
        console.error("Checkout submission error:", error);
        toast.error(tToast("somethingWentWrong"));
      }
    });
  };

  // Item counts: the server checks stock and the summary is priced again.
  const handleQuantityChange = async (item: { id: string }, quantity: number) => {
    if (busyItemId) return;
    setBusyItemId(item.id);
    try {
      const result = await updateCartItem(item.id, quantity);
      if (!result.success) {
        if ("minimum" in result) toast.error(result.error);
        else toast.error(t(result.error === "Insufficient stock" ? "simpleForm.notEnoughStock" : "simpleForm.itemNotSaved"));
        return;
      }
      await refreshCart();
      // Fewer items can take the cart below a free gift's amount: the server removed it.
      const removedGifts = (result as { removedGiftIds?: string[] }).removedGiftIds ?? [];
      const next = (
        quantity <= 0
          ? cartLines.filter((line) => line.id !== item.id)
          : cartLines.map((line) => (line.id === item.id ? { ...line, quantity } : line))
      ).filter((line) => !removedGifts.includes(line.id));
      if (next.length === 0) {
        if (onPage) onPage.onEmpty();
        else router.push("/cart");
        return;
      }
      setCartLines(next);
      setPriceRevision((n) => n + 1);
    } catch {
      toast.error(t("simpleForm.itemNotSaved"));
    } finally {
      setBusyItemId(null);
    }
  };

  const noteField = (item: CheckoutFormItem) => (
    <div className="grid gap-1.5">
      {customForm ? (
        <StoreFieldLabel htmlFor="notes" text={tf("notes")} required={item.mode === "required"} />
      ) : (
        <Label htmlFor="notes">{t("orderNotes")}</Label>
      )}
      <FormField
        control={form.control as any}
        name="notes"
        render={({ field }) => (
          <Textarea
            {...field}
            id="notes"
            placeholder={t("specialInstructions")}
            rows={2}
            maxLength={customForm ? CHECKOUT_NOTES_MAX : undefined}
            aria-invalid={answerError?.key === "notes" || undefined}
            className="w-full resize-none"
          />
        )}
      />
      {answerError?.key === "notes" && (
        <p role="alert" className="text-xs text-red-500">{tf("errors.required")}</p>
      )}
      {form.formState.errors.notes && (
        <p className="text-xs md:text-sm text-red-500">{form.formState.errors.notes.message}</p>
      )}
    </div>
  );

  /** The fields that aren't part of the address: the note, another phone, and the seller's own. */
  const extraField = (item: CheckoutFormItem) =>
    item.key === "notes" ? (
      noteField(item)
    ) : (
      <StoreAnswerField
        item={item}
        value={checkoutAnswers[item.key]}
        error={answerError?.key === item.key ? answerError.error : null}
        onChange={(value) => {
          setCheckoutAnswers((current) => ({ ...current, [item.key]: value }));
          setAnswerError(null);
        }}
      />
    );

  const emailField = orderEmailField && {
    value: orderEmail,
    required: emailRequired,
    invalid: orderEmailInvalid,
    forFile: hasDigital,
    onChange: (value: string) => {
      setOrderEmail(value);
      setOrderEmailInvalid(false);
    },
  };

  // The seller's layout on a computer; a phone, and a product page, always show one column.
  const layout = onPage ? "oneColumn" : (storeCheckout?.page.layout ?? "formFirst");
  const twoColumns = layout !== "oneColumn";
  const formColumn = layout === "summaryFirst" ? "lg:col-start-2" : "lg:col-start-1";
  const summaryColumn = layout === "summaryFirst" ? "lg:col-start-1" : "lg:col-start-2";

  const handleCouponApplied = useCallback(
    (data: {
      coupon: {
        code: string;
        name: string;
        discountType: string;
        discountValue?: string | number;
      };
      summary: CheckoutSummary;
    }) => {
      setAppliedCoupon(data.coupon);
      setSummary(data.summary);
      form.setValue("couponCode", data.coupon.code);
    },
    [form]
  );

  const handleCouponRemoved = useCallback(
    (newSummary: CheckoutSummary) => {
      setAppliedCoupon(null);
      setSummary(newSummary);
      form.setValue("couponCode", "");
    },
    [form]
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Two halves on desktop: the form, payment and Buy button, then the
            summary beside them. On phones the summary sits before the button,
            so the total is seen before buying. */}
        <div className={cn("grid grid-cols-1 gap-4 md:gap-6", twoColumns ? "lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-10" : !onPage && "mx-auto max-w-2xl")}>
          {/* Shipping Information */}
          <div className={cn("min-w-0 space-y-4 md:space-y-6", twoColumns && cn(formColumn, "lg:row-start-1"))}>
            {storeCheckout && hasPhysical && (deliveryMethods.length > 1 || isPickup) && (
              <FulfillmentChoice
                methods={deliveryMethods}
                method={chosenMethod}
                onMethodChange={setChosenMethod}
                places={pickupPlaces}
                placeId={pickupPlaceId}
                onPlaceChange={setPickupPlaceId}
              />
            )}
            <SimpleCheckoutForm
              address={address}
              saved={savedAddresses}
              email={emailField}
              whatsappNote={checkoutData.whatsappConfirmation === true}
              items={mainFields}
              extraField={extraField}
              contactOnly={isPickup || digitalOnly}
              // With no address the country only sets the phone's format, so it shows when there is a choice.
              askCountry={digitalOnly && (addressCountries?.options.length ?? 0) > 1 && !storeCheckout?.page.allPhoneCodes}
              phoneHome={storeCheckout?.page.allPhoneCodes ? phoneCountry : null}
            />
            {isStorefront && !isPickup && !digitalOnly && (
              <p className="-mt-2 px-1 text-xs text-gray-500 md:-mt-4">{t("leadConsent")}</p>
            )}
            {/* Store websites only: one offer when the shopper tries to leave (F-116). */}
            {isStorefront && (
              <CheckoutDownsell shippingAddressId={shippingAddressId} busy={isPending} onCouponApplied={handleCouponApplied} />
            )}

            {/* Payment Method */}
            <Card className="rounded-xl md:rounded-2xl border border-gray-200 overflow-hidden pt-0">
              <div className="bg-linear-to-r from-gray-50 to-gray-100 px-4 md:px-6 py-3 md:py-5 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-sm md:text-xl font-bold text-gray-900">
                  <CreditCard className="h-4 w-4 md:h-5 md:w-5" />{" "}
                  {t("paymentMethod")}
                </CardTitle>
              </div>
              <CardContent>
                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <div className="w-full space-y-4">
                      <FieldGroup>
                        <FieldSet>
                          <RadioGroup
                            value={selectedGroup}
                            onValueChange={handleGroupChange}
                            className="flex flex-col items-stretch gap-3 w-full"
                          >
                            {paymentGroups.map((method) => (
                              <div key={method.id} className="space-y-2">
                                <FieldLabel
                                  htmlFor={method.id}
                                  className={`
                              rounded-xl border-2 w-full p-4 transition-all duration-200
                              ${
                                method.enabled
                                  ? `cursor-pointer ${
                                      selectedGroup === method.value
                                        ? "ring-2 ring-primary bg-primary/5 border-primary shadow-sm"
                                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                    }`
                                  : "cursor-not-allowed opacity-50 border-gray-200 bg-gray-50"
                              }
                            `}
                                >
                                  <Field orientation="horizontal">
                                    <RadioGroupItem
                                      value={method.value}
                                      id={method.id}
                                      disabled={!method.enabled}
                                    />
                                    <FieldContent>
                                      <FieldTitle className="text-xs md:text-sm">
                                        {method.title}
                                        {!method.enabled && method.disabledLabel && (
                                          <span className="ml-2 text-xs text-orange-600 font-normal">
                                            ({method.disabledLabel})
                                          </span>
                                        )}
                                      </FieldTitle>
                                      <FieldDescription className="text-xs">
                                        {method.description}
                                      </FieldDescription>
                                    </FieldContent>
                                    {method.logos && method.logos.length > 0 ? (
                                      <span dir="ltr" className="flex max-w-[45%] shrink-0 flex-wrap items-center justify-end gap-1 self-center">
                                        {method.logos.map((logo) => (
                                          <Image
                                            key={logo.src}
                                            src={logo.src}
                                            alt={logo.alt}
                                            title={logo.alt}
                                            width={logo.card ? 36 : 24}
                                            height={24}
                                            className={logo.card ? "h-6 w-9 rounded-[3px] ring-1 ring-black/10" : "h-6 w-6 object-contain"}
                                          />
                                        ))}
                                      </span>
                                    ) : method.cash ? (
                                      <Banknote aria-hidden className="size-6 shrink-0 self-center text-emerald-700" />
                                    ) : null}
                                  </Field>
                                </FieldLabel>

                                {method.id === "online_manual" &&
                                  selectedGroup === "online_manual" && (
                                    <RadioGroup
                                      value={field.value}
                                      onValueChange={field.onChange}
                                      className="ms-4 flex flex-col gap-2 border-s-2 border-primary/20 ps-3"
                                    >
                                      {manualMethods.map((child) => (
                                        <FieldLabel
                                          key={child.value}
                                          htmlFor={`payment-${child.value}`}
                                          className={`rounded-lg border-2 w-full p-3 cursor-pointer transition-all duration-200 ${
                                            field.value === child.value
                                              ? "ring-2 ring-primary bg-primary/5 border-primary shadow-sm"
                                              : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                          }`}
                                        >
                                          <Field orientation="horizontal">
                                            <RadioGroupItem
                                              value={child.value}
                                              id={`payment-${child.value}`}
                                            />
                                            <Image
                                              src={child.logo}
                                              alt={t(child.titleKey as any)}
                                              title={t(child.titleKey as any)}
                                              width={28}
                                              height={28}
                                              className="h-7 w-7 object-contain shrink-0"
                                            />
                                            <FieldContent>
                                              <FieldTitle className="text-xs md:text-sm">
                                                {t(child.titleKey as any)}
                                              </FieldTitle>
                                            </FieldContent>
                                          </Field>
                                        </FieldLabel>
                                      ))}
                                    </RadioGroup>
                                  )}

                                {method.id === "wallet" &&
                                  selectedGroup === "wallet" &&
                                  !isWalletEligible && (
                                    <RadioGroup
                                      value={field.value}
                                      onValueChange={field.onChange}
                                      className="ms-4 flex flex-col gap-2 border-s-2 border-primary/20 ps-3"
                                    >
                                      {MANUAL_PAYMENT_METHODS.map((child) => {
                                        const childValue =
                                          toWalletPartialPaymentMethod(
                                            child.value,
                                          );
                                        return (
                                          <FieldLabel
                                            key={childValue}
                                            htmlFor={`payment-${childValue}`}
                                            className={`rounded-lg border-2 w-full p-3 cursor-pointer transition-all duration-200 ${
                                              field.value === childValue
                                                ? "ring-2 ring-primary bg-primary/5 border-primary shadow-sm"
                                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                            }`}
                                          >
                                            <Field orientation="horizontal">
                                              <RadioGroupItem
                                                value={childValue}
                                                id={`payment-${childValue}`}
                                              />
                                              <Image
                                                src={child.logo}
                                                alt={t(child.titleKey as any)}
                                                title={t(child.titleKey as any)}
                                                width={28}
                                                height={28}
                                                className="h-7 w-7 object-contain shrink-0"
                                              />
                                              <FieldContent>
                                                <FieldTitle className="text-xs md:text-sm">
                                                  {t(child.titleKey as any)}
                                                </FieldTitle>
                                              </FieldContent>
                                            </Field>
                                          </FieldLabel>
                                        );
                                      })}
                                    </RadioGroup>
                                  )}
                              </div>
                            ))}
                          </RadioGroup>
                        </FieldSet>
                      </FieldGroup>

                      {paymentGroups.length === 0 && (
                        <p className="text-xs md:text-sm text-orange-600">
                          {digitalNoCod ? t("digitalNoPaymentMethod") : t("noPaymentMethodsAvailable")}
                        </p>
                      )}

                      {form.formState.errors.paymentMethod && (
                        <p className="text-xs md:text-sm text-red-500 mt-2">
                          {form.formState.errors.paymentMethod.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </CardContent>
            </Card>

            {/* A form saved before F-194 keeps its extra fields here, below the payment. */}
            {fieldGroups.afterPayment.length > 0 && (
              <Card className="gap-0 overflow-hidden rounded-xl border border-gray-200 p-0 md:rounded-2xl">
                <div className="border-b border-gray-200 bg-linear-to-r from-gray-50 to-gray-100 px-4 py-3 md:px-6 md:py-5">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold text-gray-900 md:text-xl">
                    <Info className="size-4 md:size-5" aria-hidden />
                    {t("orderDetails")}
                  </CardTitle>
                </div>
                <CardContent className="grid gap-4 p-4 md:p-6">
                  {fieldGroups.afterPayment.map((item) => (
                    <Fragment key={item.key}>{withStoreFieldHint(item, item.key === "email" ? emailField && <OrderEmailField {...emailField} /> : extraField(item))}</Fragment>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className={cn("h-fit min-w-0", twoColumns && cn(summaryColumn, "lg:sticky lg:top-8 lg:row-span-2 lg:row-start-1"))}>
            <OrderSummary
              items={cartLines}
              onQuantityChange={handleQuantityChange}
              busyItemId={busyItemId}
              summary={summary}
              showShipping={!digitalOnly}
              enableCoupons
              isLoggedIn={isLoggedIn}
              shippingAddressId={shippingAddressId}
              pickup={isPickup}
              isRecalculatingShipping={isRecalculatingShipping}
              onCouponApplied={handleCouponApplied}
              onCouponRemoved={handleCouponRemoved}
              appliedCoupon={appliedCoupon}
              deposit={depositRows}
              onlinePaymentFee={onlinePaymentFee}
            >
              {isZoneShipping && !shippingRefusal && storeShipping?.daysMin != null && storeShipping.daysMax != null && (
                <p className="text-xs md:text-sm text-gray-600">
                  {t("arrivesIn", {
                    min: storeShipping.daysMin,
                    max: storeShipping.daysMax,
                  })}
                </p>
              )}
            </OrderSummary>
          </div>

          {/* Buy now */}
          <div className={cn("space-y-3 self-start md:space-y-4", twoColumns && cn(formColumn, "lg:row-start-2"))}>
            {unavailable && (
              <p role="alert" className="text-xs md:text-sm text-orange-600">
                {unavailable}
              </p>
            )}
            {storeCheckout?.page.note && (
              <p dir="auto" className="text-xs break-words whitespace-pre-line text-gray-600 md:text-sm">
                {storeCheckout.page.note}
              </p>
            )}
            {shippingRefusal && (
              <p role="alert" className="text-xs md:text-sm text-orange-600">
                {shippingRefusal}
              </p>
            )}
            {minOrderMessage && (
              <p role="alert" className="text-xs md:text-sm text-orange-600">
                <PriceText locale={locale}>{minOrderMessage}</PriceText>
              </p>
            )}
            {minOrderIssues.length > 0 && (
              <div role="alert" className="mb-2 space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs md:text-sm text-orange-800">
                <p className="font-semibold">{t("minOrderQuantityTitle")}</p>
                <ul className="space-y-2">
                  {minOrderIssues.map((issue) => (
                    <li key={issue.productId} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1">{t("minOrderQuantityErrorItem", { title: issue.title, minimum: issue.minimum, current: issue.current })}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={Boolean(busyItemId)}
                        onClick={() => void handleQuantityChange({ id: issue.lineId }, issue.lineQuantity + issue.missing)}
                      >
                        {t("minOrderQuantityFix", { missing: issue.missing })}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!shippingRefusal && noMethodInCurrency && (
              <p role="alert" className="text-xs md:text-sm text-orange-600">
                {t("noPaymentInCurrency")}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              // The store's brand colour from its theme (owner, 2026-11-29); the default primary off a store site.
              className="w-full h-10 md:h-12 text-xs md:text-base font-semibold transition-all duration-200 bg-[var(--sf-brand,var(--primary))] text-[var(--sf-brand-ink,var(--primary-foreground))] hover:bg-[var(--sf-brand,var(--primary))] hover:opacity-90"
              disabled={isPending || !canPlaceOrder}
            >
              <span className="truncate">{isPending ? t("placingOrder") : storeCheckout?.page.buttonText || t("placeOrder")}</span>
            </Button>

            {!onPage && <Link href="/cart">
              <Button
                variant="outline"
                className="w-full h-9 md:h-11 text-xs md:text-sm border-2 hover:bg-gray-50 transition-colors"
              >
                <ArrowLeft className="h-3 w-3 md:h-4 md:w-4 mr-2" />
                {t("backToCart")}
              </Button>
            </Link>}
          </div>
        </div>
      </form>
    </Form>
  );
};
