import {
  and,
  db,
  eq,
  inArray,
  orderItems,
  orders,
  sellerCustomDomains,
  type shipments,
  storeBlockedPhones,
  stores as storesTable,
  userWalletTransactions,
  users,
} from "@workspace/db";
import { WALLET_REFERENCE_TYPES } from "@workspace/db/wallet";
import { hasOrderRisk, type OrderRisk } from "@workspace/lib/customers";
import { loadStoreOrderRisks } from "@workspace/lib/customers/server";
import { normalizeBlockedPhone } from "@workspace/lib/stores/blocked-phones";
import { storeUrl } from "@workspace/lib/storefront";
import { getStorefrontProductUrl } from "@/lib/constants";
import { loadProductStoreLinks } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store-links.data";
import { isSellerHandledLine, resolveSellerOrderFlow } from "./order-flow.lib";
import { canRestockReturn } from "./order-stock.lib";
import {
  parseOrderConfirmLocale,
  parseOrderConfirmTemplate,
  renderOrderConfirmMessage,
  renderOrderDetailsMessage,
  unconfirmedHours,
} from "./order-confirm.lib";
import { DEFAULT_CURRENCY } from "@workspace/lib";
import { readOrderDeposit } from "@workspace/lib/orders/cod-deposit";
import { readCheckoutAnswers } from "@workspace/lib/orders/checkout-answers";
import { orderEmailRecipient } from "@workspace/lib/orders/notification-email";
import { pickupLabel } from "@workspace/lib/stores/fulfillment-options";
import { manualCameFrom } from "@workspace/lib/orders/manual";
import { isSouqOrderMetadata } from "@workspace/lib/souq";
import { parseBundleSnapshot } from "@workspace/lib/products/bundles";
import { loadSupplierStandings, type SupplierStanding } from "@workspace/lib/suppliers/state/server";
import {
  pickProductSlug,
  resolveCustomerEmail,
  resolveCustomerName,
  resolveCustomerPhone,
} from "./orders.lib";
import { orderRuleLabels, readOrderRules } from "@/lib/order-rules/order-rules.lib";
import type { OrderSummary, SellerOrderBosta, SellerOrderRow } from "./orders.types";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";

const toNumber = (value: string | number | null | undefined) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** The seller's stores and integrations a row needs. Loaded once per request. */
export type OrderRowContext = {
  stores: { id: string; name: string; subdomain: string }[];
  /** Stores of this seller with Bosta connected, and when they ship (BS-08/09). */
  bostaStores: ReadonlyMap<string, { autoShip: "manual" | "on_confirm"; canCancel: boolean }>;
  /** Stores of this seller with Wassalha (Egypt Post) set up (F-12c). */
  wassalhaStores: ReadonlySet<string>;
  /** Stores of this seller with ShipBlu connected (F-210). */
  shipbluStores?: ReadonlySet<string>;
};

/** Only orders with at least one line of this seller, whatever ids were asked for. */
const ownOrders = (sellerId: string) =>
  inArray(orders.id, db.select({ id: orderItems.orderId }).from(orderItems).where(eq(orderItems.sellerId, sellerId)));

const loadWalletPaid = async (ids: string[]) => {
  const rows = await db
    .select({ orderId: userWalletTransactions.referenceId })
    .from(userWalletTransactions)
    .where(
      and(
        eq(userWalletTransactions.referenceType, WALLET_REFERENCE_TYPES.order),
        eq(userWalletTransactions.type, "order_payment"),
        eq(userWalletTransactions.status, "completed"),
        inArray(userWalletTransactions.referenceId, ids),
      ),
    );
  return new Set(rows.map((w) => w.orderId));
};

/** One flow for the list, the selection and the server action. */
function orderFlow(
  sellerId: string,
  order: {
    id: string;
    status: string | null;
    paymentStatus: string | null;
    isDigitalOnly: boolean | null;
    isTest: boolean | null;
    depositStatus: string | null;
    orderItems: { sellerId: string; fulfillmentType: string | null }[];
    shipments: { status: string; sellerId: string | null; externalId: string | null }[];
  },
  walletPaid: ReadonlySet<string | null>,
  suppliers: ReadonlyMap<string, SupplierStanding>,
) {
  const mine = order.orderItems.filter((i) => i.sellerId === sellerId);
  const shipment = order.shipments[0] ?? null;
  return resolveSellerOrderFlow({
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    isDigitalOnly: order.isDigitalOnly,
    allLinesOwned: order.orderItems.every((i) => i.sellerId === sellerId),
    sellerFulfilled: mine.some((i) => isSellerHandledLine(i.fulfillmentType)),
    shipment: shipment
      ? { status: shipment.status, ownedBySeller: shipment.sellerId === sellerId, carrierManaged: Boolean(shipment.externalId) }
      : null,
    walletPaid: walletPaid.has(order.id),
    isTest: order.isTest,
    depositStatus: order.depositStatus,
    supplier: suppliers.get(order.id),
  });
}

/**
 * What selecting or queueing an order needs, without the rest of the row: the
 * whole filtered list can be selected, and most of it never reaches the page.
 * In the order of `ids`; ids that are not this seller's are dropped.
 */
export async function loadOrderSummaries(
  sellerId: string,
  ids: string[],
  { bostaStores, wassalhaStores }: Pick<OrderRowContext, "bostaStores" | "wassalhaStores">,
  /** A staff member's store (F-09d): only that store's orders, in the same SQL. */
  { storeId }: { storeId?: string } = {},
): Promise<OrderSummary[]> {
  if (ids.length === 0) return [];
  const [list, walletPaid, suppliers] = await Promise.all([
    db.query.orders.findMany({
      where: and(inArray(orders.id, ids), ownOrders(sellerId), storeId ? eq(orders.storeId, storeId) : undefined),
      columns: { id: true, status: true, paymentStatus: true, isDigitalOnly: true, storeId: true, isTest: true, depositStatus: true, deliveryMethod: true },
      with: {
        shipments: { columns: { status: true, sellerId: true, externalId: true, carrier: true, trackingNumber: true } },
        orderItems: { columns: { sellerId: true, fulfillmentType: true } },
      },
    }),
    loadWalletPaid(ids),
    loadSupplierStandings(db, ids),
  ]);
  const byId = new Map(list.map((o) => [o.id, o]));
  return ids.flatMap((id) => {
    const o = byId.get(id);
    if (!o) return [];
    const shipment = o.shipments[0] ?? null;
    return [
      {
        id: o.id,
        storeId: o.storeId,
        flow: orderFlow(sellerId, o, walletPaid, suppliers),
        bostaConnected: Boolean(o.deliveryMethod !== "pickup" && o.storeId && bostaStores.has(o.storeId)),
        wassalhaConnected: Boolean(o.deliveryMethod !== "pickup" && o.storeId && wassalhaStores.has(o.storeId)),
        wassalhaExported: shipment?.carrier === "wassalha" && shipment.sellerId === sellerId,
        wassalhaTracking: shipment?.carrier === "wassalha" && shipment.sellerId === sellerId ? shipment.trackingNumber : null,
        bosta:
          shipment?.carrier === "bosta" && shipment.sellerId === sellerId
            ? { trackingNumber: shipment.trackingNumber }
            : null,
      },
    ];
  });
}

/** What the order screens show of a shipment at a shipping company with an API. */
const carrierShipment = (
  shipment: Pick<
    typeof shipments.$inferSelect,
    "trackingNumber" | "externalStateCode" | "externalState" | "externalId" | "needsAttention" | "lastError" | "lastSyncedAt"
  >,
): SellerOrderBosta => ({
  trackingNumber: shipment.trackingNumber,
  stateCode: shipment.externalStateCode,
  state: shipment.externalState === "creating" ? null : shipment.externalState,
  creating: shipment.externalState === "creating" && !shipment.externalId,
  needsAttention: shipment.needsAttention,
  lastError: shipment.lastError,
  lastSyncedAt: shipment.lastSyncedAt,
});

/**
 * Full rows for /orders, in the order of `ids`: orders with at least one of
 * this seller's lines (other ids are dropped), carrying only their lines plus
 * what the order panel and its status actions need (no second fetch when a
 * seller opens one). The ids come from orders-list.query.ts.
 */
export async function loadSellerOrders(
  sellerId: string,
  ids: string[],
  { stores, bostaStores, wassalhaStores, shipbluStores }: OrderRowContext,
  /**
   * `withRisks`: the export has no risk column, and risks are the costly part of a row.
   * `storeId`: a staff member's store (F-09d): only that store's orders, in the same SQL.
   */
  options: { withRisks?: boolean; storeId?: string } = {},
): Promise<SellerOrderRow[]> {
  if (ids.length === 0) return [];
  const found = await db.query.orders.findMany({
    where: and(inArray(orders.id, ids), ownOrders(sellerId), options.storeId ? eq(orders.storeId, options.storeId) : undefined),
    columns: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      subtotal: true,
      shippingCost: true,
      discountAmount: true,
      totalAmount: true,
      paymentFeeAmount: true,
      depositAmount: true,
      depositPercent: true,
      depositStatus: true,
      depositPaidAt: true,
      currency: true,
      notes: true,
      isGift: true,
      giftMessage: true,
      isDigitalOnly: true,
      deliveryMethod: true,
      isTest: true,
      storeId: true,
      metadata: true,
      orderSource: true,
      createdAt: true,
      shippedAt: true,
      deliveredAt: true,
      cancelledAt: true,
    },
    with: {
      user: { columns: { email: true, fullName: true, phone: true, isGuest: true } },
      userAddress_shippingAddressId: {
        columns: {
          fullName: true,
          phone: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postalCode: true,
          country: true,
          deliveryInstructions: true,
          latitude: true,
          longitude: true,
        },
      },
      shipments: {
        columns: {
          id: true,
          status: true,
          sellerId: true,
          riderId: true,
          failureReason: true,
          carrier: true,
          externalId: true,
          trackingNumber: true,
          externalStateCode: true,
          externalState: true,
          needsAttention: true,
          lastError: true,
          lastSyncedAt: true,
        },
      },
      // Every line, so a multi-seller order is recognised; only ours are shown.
      orderItems: {
        columns: {
          id: true,
          sellerId: true,
          productId: true,
          productName: true,
          variantName: true,
          sku: true,
          quantity: true,
          price: true,
          total: true,
          fulfillmentType: true,
          customerInputs: true,
          preorderShipsAt: true,
          isPreorder: true,
          bundleItems: true,
        },
        with: {
          product: {
            // productType: F-108d, the order panel's "Digital delivery".
            columns: { images: true, productType: true },
            with: { productTranslations: { columns: { locale: true, slug: true } } },
          },
        },
      },
    },
  });

  if (found.length === 0) return [];
  const byId = new Map(found.map((o) => [o.id, o]));
  const list = ids.flatMap((id) => byId.get(id) ?? []);
  const riderIds = [
    ...new Set(list.flatMap((o) => o.shipments.map((s) => s.riderId)).filter((id): id is string => Boolean(id))),
  ];

  const ownLines = list.flatMap((o) => o.orderItems.filter((i) => i.sellerId === sellerId));
  const slugByProduct = new Map(
    ownLines.map((i) => [i.productId, pickProductSlug(i.product?.productTranslations)]),
  );

  const ownStoreIds = stores.map((s) => s.id);
  const [walletPaidOrders, riders, domains, marketplaceLinks, blocked, storeConfirm, risks, suppliers] = await Promise.all([
    loadWalletPaid(ids),
    riderIds.length
      ? db.select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, riderIds))
      : Promise.resolve([]),
    db
      .select({ storeId: sellerCustomDomains.storeId, domain: customDomainPublicHostSql() })
      .from(sellerCustomDomains)
      .where(and(eq(sellerCustomDomains.sellerId, sellerId), eq(sellerCustomDomains.status, "active"))),
    // Marketplace orders have no store: link the store site that shows the product.
    loadProductStoreLinks(
      [...slugByProduct].map(([id, slug]) => ({ id, slug })),
    ),
    // Phones this seller blocked on their stores (ROADMAP.md F-02).
    ownStoreIds.length
      ? db
          .select({ storeId: storeBlockedPhones.storeId, phone: storeBlockedPhones.phone })
          .from(storeBlockedPhones)
          .where(inArray(storeBlockedPhones.storeId, ownStoreIds))
      : Promise.resolve([]),
    // Each store's WhatsApp confirm template and language (ROADMAP.md F-02g).
    ownStoreIds.length
      ? db
          .select({ id: storesTable.id, settings: storesTable.settings, defaultLocale: storesTable.defaultLocale })
          .from(storesTable)
          .where(and(eq(storesTable.sellerId, sellerId), inArray(storesTable.id, ownStoreIds)))
      : Promise.resolve([]),
    // Refusals and quick duplicates of the same phone on the same store (ROADMAP.md F-02d).
    options.withRisks === false
      ? Promise.resolve(new Map<string, OrderRisk>())
      : loadStoreOrderRisks(
          sellerId,
          list.map((o) => ({
            orderId: o.id,
            storeId: o.storeId,
            addressPhone: o.userAddress_shippingAddressId?.phone ?? null,
            userPhone: o.user?.phone ?? null,
          })),
        ),
    loadSupplierStandings(db, ids),
  ]);
  const confirmByStore = new Map(
    storeConfirm.map((row) => [
      row.id,
      {
        template: parseOrderConfirmTemplate(row.settings),
        locale: parseOrderConfirmLocale(row.settings) ?? (row.defaultLocale === "en" ? ("en" as const) : ("ar" as const)),
      },
    ]),
  );
  const rulesByStore = new Map(storeConfirm.map((row) => [row.id, readOrderRules(row.settings)]));
  const now = Date.now();
  const blockedKeys = new Set(blocked.map((b) => `${b.storeId}:${b.phone}`));
  const isBlocked = (storeId: string | null, phone: string | null) => {
    const normalized = phone ? normalizeBlockedPhone(phone) : null;
    return Boolean(storeId && normalized && blockedKeys.has(`${storeId}:${normalized}`));
  };

  const riderNames = new Map(riders.map((r) => [r.id, r.fullName]));
  const domainByStore = new Map(domains.map((d) => [d.storeId, d.domain]));
  const storeById = new Map(stores.map((s) => [s.id, s]));

  const productUrl = (storeId: string | null, productId: string): string | null => {
    const slug = slugByProduct.get(productId);
    if (!slug) return null;
    const store = storeId ? storeById.get(storeId) : undefined;
    if (store) {
      return `${storeUrl(store.subdomain, domainByStore.get(store.id) ?? null)}/products/${encodeURIComponent(slug)}`;
    }
    return marketplaceLinks.get(productId) ?? getStorefrontProductUrl(encodeURIComponent(slug));
  };

  return list.map((o) => {
    const mine = o.orderItems.filter((i) => i.sellerId === sellerId);
    const shipment = o.shipments[0] ?? null;
    const addr = o.userAddress_shippingAddressId;
    const store = o.storeId ? storeById.get(o.storeId) : undefined;
    const customerPhone = resolveCustomerPhone(o);

    const flow = orderFlow(sellerId, o, walletPaidOrders, suppliers);

    const confirm = o.storeId ? confirmByStore.get(o.storeId) : undefined;
    const createdAt = o.createdAt ?? new Date(now).toISOString();
    // What the WhatsApp buttons send (F-02g): a store order with a phone, never a test order.
    const messageSource =
      store && customerPhone && !o.isTest
        ? {
            order: {
              customerName: resolveCustomerName(o, ""),
              customerPhone,
              orderNumber: o.orderNumber,
              subtotal: o.subtotal ?? "0",
              shippingCost: o.shippingCost ?? "0",
              discountAmount: o.discountAmount ?? "0",
              totalAmount: o.totalAmount ?? "0",
              currency: o.currency,
              lines: mine.map((i) => ({ productName: i.productName, variantName: i.variantName, quantity: i.quantity ?? 1 })),
              // A digital-only order's row is a name and phone, no address (F-108f).
              address: addr?.addressLine1
                ? {
                    line: [o.deliveryMethod === "pickup" && pickupLabel(confirm?.locale ?? "ar"), addr.addressLine1, addr.addressLine2].filter(Boolean).join(", "),
                    area: [addr.city, addr.state].filter(Boolean).join(" , "),
                  }
                : null,
            },
            storeName: store.name,
            locale: confirm?.locale ?? ("ar" as const),
          }
        : null;

    return {
      id: o.id,
      orderNumber: o.orderNumber,
      createdAt,
      storeId: o.storeId,
      storeName: store?.name ?? null,
      customerName: resolveCustomerName(o, ""),
      customerPhone,
      ruleLabels: orderRuleLabels((o.storeId && rulesByStore.get(o.storeId)) || [], {
        total: o.totalAmount ?? 0,
        items: mine.reduce((n, i) => n + (i.quantity ?? 1), 0),
        paymentMethod: o.paymentMethod,
        products: mine.map((i) => i.productName),
      }),
      customerBlocked: Boolean(store) && isBlocked(o.storeId, customerPhone),
      risk: (() => {
        const risk = risks.get(o.id);
        return hasOrderRisk(risk) ? risk : null;
      })(),
      // A guest has no email of their own; the one typed at checkout is on the order.
      customerEmail: resolveCustomerEmail(o) ?? orderEmailRecipient({ metadata: o.metadata, accountEmail: null }),
      isGuest: o.user?.isGuest ?? false,
      address: addr
        ? {
            fullName: addr.fullName,
            phone: addr.phone,
            line: [addr.addressLine1, addr.addressLine2].filter(Boolean).join(", "),
            area: [addr.city, addr.state, addr.postalCode].filter(Boolean).join(", "),
            country: addr.country,
            instructions: addr.deliveryInstructions,
            latitude: toNumber(addr.latitude),
            longitude: toNumber(addr.longitude),
          }
        : null,
      notes: o.notes,
      answers: readCheckoutAnswers(o.metadata),
      giftMessage: o.isGift ? o.giftMessage : null,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      subtotal: o.subtotal ?? "0",
      shippingCost: o.shippingCost ?? "0",
      discountAmount: o.discountAmount ?? "0",
      totalAmount: o.totalAmount ?? "0",
      paymentFee: o.paymentFeeAmount ?? "0",
      currency: o.currency ?? DEFAULT_CURRENCY,
      deposit: (() => {
        const deposit = readOrderDeposit(o);
        if (!deposit) return null;
        const meta = (o.metadata ?? {}) as Record<string, unknown>;
        return {
          amount: (deposit.amountPiastres / 100).toFixed(2),
          remainder: (deposit.remainderPiastres / 100).toFixed(2),
          percent: deposit.percent,
          status: deposit.status,
          paidAt: o.depositPaidAt,
          paidVia: meta.depositPaidVia === "gateway" || meta.depositPaidVia === "transfer" ? meta.depositPaidVia : null,
          reportedAt: typeof meta.paymentSelfReportedAt === "string" && deposit.status === "reported" ? meta.paymentSelfReportedAt : null,
        };
      })(),
      lines: mine.map((i) => ({
        id: i.id,
        productName: i.productName,
        variantName: i.variantName,
        sku: i.sku,
        quantity: i.quantity ?? 1,
        price: i.price ?? "0",
        total: i.total ?? "0",
        image: (i.product?.images as string[] | null | undefined)?.[0] ?? null,
        productUrl: productUrl(o.storeId, i.productId),
        customerInputs: i.customerInputs ?? null,
        preorderShipsAt: i.preorderShipsAt ?? null,
        isPreorder: i.isPreorder,
        bundleItems: parseBundleSnapshot(i.bundleItems),
      })),
      itemCount: mine.reduce((n, i) => n + (i.quantity ?? 1), 0),
      failureReason: shipment?.failureReason ?? null,
      riderName: shipment?.riderId ? (riderNames.get(shipment.riderId) ?? null) : null,
      bostaConnected: Boolean(o.deliveryMethod !== "pickup" && o.storeId && bostaStores.has(o.storeId)),
      bostaAutoShip: Boolean(o.storeId && bostaStores.get(o.storeId)?.autoShip === "on_confirm"),
      bostaCanCancel: Boolean(o.storeId && bostaStores.get(o.storeId)?.canCancel),
      wassalhaConnected: Boolean(o.deliveryMethod !== "pickup" && o.storeId && wassalhaStores.has(o.storeId)),
      wassalhaExported: shipment?.carrier === "wassalha" && shipment.sellerId === sellerId,
      wassalhaTracking: shipment?.carrier === "wassalha" && shipment.sellerId === sellerId ? shipment.trackingNumber : null,
      bosta: shipment?.carrier === "bosta" && shipment.sellerId === sellerId ? carrierShipment(shipment) : null,
      shipbluConnected: Boolean(o.deliveryMethod !== "pickup" && o.storeId && shipbluStores?.has(o.storeId)),
      shipblu: shipment?.carrier === "shipblu" && shipment.sellerId === sellerId ? carrierShipment(shipment) : null,
      flow,
      isManual: o.orderSource === "manual",
      cameFrom: manualCameFrom(o.metadata),
      isTest: o.isTest,
      // F-118h: the shopper came from Tallaby Souq (orders.metadata.utm, F-26a). A label only.
      fromSouq: isSouqOrderMetadata(o.metadata),
      // F-108d: the "Digital" badge and the order panel's "Digital delivery".
      isDigitalOnly: Boolean(o.isDigitalOnly),
      pickup: o.deliveryMethod === "pickup",
      hasDigital: mine.some((i) => i.product?.productType === "digital"),
      canRestockReturn: canRestockReturn(flow.stage, o.metadata, Boolean(flow.readOnly)),
      confirmMessage:
        // Never a WhatsApp message for a test order: its buyer is the seller (F-76).
        messageSource && confirm && flow.stage === "new"
          ? renderOrderConfirmMessage(confirm.template, messageSource)
          : null,
      detailsMessage:
        messageSource && !(confirm && flow.stage === "new") ? renderOrderDetailsMessage(messageSource) : null,
      unconfirmedHours: unconfirmedHours(flow.stage, createdAt, now),
      shippedAt: o.shippedAt,
      deliveredAt: o.deliveredAt,
      cancelledAt: o.cancelledAt,
    } satisfies SellerOrderRow;
  });
}
