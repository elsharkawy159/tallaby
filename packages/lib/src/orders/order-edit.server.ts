import { invalidateProductInventory, type CacheInvalidation } from "@workspace/cache/invalidate";
import {
  and,
  db,
  digitalOrders,
  eq,
  inArray,
  isNull,
  orderItems,
  orders,
  products,
  productTranslations,
  productVariants,
  returnItems,
  reviews,
  sellerPayoutItems,
  shipments,
  sql,
  stores,
} from "@workspace/db";
import {
  decrementStock,
  InsufficientStockError,
  mergeStockLines,
  orderLineStockLines,
  restoreStock,
  stockResultSource,
  toStockLines,
  type StockResult,
} from "@workspace/db/inventory";
import { readOrderTallabyPay, storeGatewayOrderMetadata } from "../payments/store-gateways.lib";
import { getStorefrontGateway } from "../payments/store-gateways.server";
import { parseStorePayments, storefrontCheckoutMethods } from "../payments/store-methods";
import { bundleOrderProblem, bundleSnapshot, type BundleSnapshotItem } from "../products/bundles.lib";
import { loadBundleItems } from "../products/bundles.server";
import { preorderSnapshotDate } from "../products/preorder.lib";
import { isOrderMoneyIn, type SellerOrderFlow } from "../store-api/orders/order-flow.lib";
import { isStockOnShelf } from "../store-api/orders/order-stock.lib";
import { loadSellerOrder, SellerOrderActionError } from "../store-api/orders/seller-order-actions.server";
import { storeSellsProduct } from "../stores/catalog.server";
import { isAtSupplier } from "../suppliers/supplier-state.server";
import { getTallabyPaySettings } from "../tallaby-pay/settings.server";
import { parseStoreCurrency } from "../utils/formatPrice";
import { isDepositStatus } from "./cod-deposit.lib";
import {
  appendOrderEdit,
  editedDeposit,
  editedDiscountLines,
  editedLineDiscounts,
  isOrderEditTotalTooLarge,
  orderEditTotals,
  piastresText,
  readOrderEdits,
  splitByWeight,
  storedOrderExtra,
  type OrderEditEntry,
  type OrderEditErrorKey,
  type OrderEditInput,
  type StoredDeposit,
} from "./order-edit.lib";
import { formatVariantTitleFromCart, pickProductTitle } from "./place-order.lib";

/**
 * A seller edits their order (ROADMAP.md F-188b, F-188c). One transaction on the
 * locked order: its lines, its amounts, its deposit, the stock difference and a
 * history entry. It never posts to a wallet or ledger, never touches a payment
 * row and never charges or refunds Tallaby's fee (owner, 2026-12-28).
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = typeof db | Tx;

export type OrderEditActor = {
  /** The account that owns the order, from the session. */
  sellerId: string;
  /** Who presses save. */
  actorId: string;
  /** A staff member's store: the order must be in it. */
  storeId?: string | null;
  /** May change a deposit, or an order with money already in. */
  canRefund: boolean;
};

const toPiastres = (amount: string | number | null | undefined) => Math.round(Number(amount ?? 0) * 100);
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

class OrderEditError extends Error {
  constructor(
    readonly key: OrderEditErrorKey,
    /** The product the message names. */
    readonly product?: string,
  ) {
    super(key);
  }
}

/** The seller may edit these; the rest aren't theirs alone, or never were a sale. */
function assertEditable(flow: SellerOrderFlow) {
  if (flow.readOnly && flow.readOnly !== "digital") throw new OrderEditError("readOnly");
}

/** The order's lines and what ties them down: a return, a payout, a download or a review. */
async function loadLines(q: Queryable, orderId: string) {
  const rows = await q
    .select({
      item: orderItems,
      productType: products.productType,
      image: sql<string | null>`${products.images}->>0`,
      productStoreId: products.storeId,
      categoryId: products.categoryId,
      brandId: products.brandId,
    })
    .from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId))
    .orderBy(orderItems.createdAt, orderItems.id);
  const ids = rows.map((row) => row.item.id);
  if (ids.length === 0) return [];
  // One after another: a transaction has one connection.
  const returned = await q.select({ id: returnItems.orderItemId }).from(returnItems).where(inArray(returnItems.orderItemId, ids));
  const paidOut = await q.select({ id: sellerPayoutItems.orderItemId }).from(sellerPayoutItems).where(inArray(sellerPayoutItems.orderItemId, ids));
  const digital = await q.select({ id: digitalOrders.orderItemId }).from(digitalOrders).where(inArray(digitalOrders.orderItemId, ids));
  const reviewed = await q.select({ id: reviews.orderItemId }).from(reviews).where(inArray(reviews.orderItemId, ids));
  const fixed = new Set([...returned, ...paidOut, ...digital].map((row) => row.id));
  const kept = new Set(reviewed.map((row) => row.id));
  return rows.map((row) => {
    const fixedQuantity = fixed.has(row.item.id) || row.productType === "digital" || Boolean(row.item.isReturned || row.item.isRefunded);
    return { ...row, fixedQuantity, removable: !fixedQuantity && !kept.has(row.item.id) };
  });
}
type LoadedLine = Awaited<ReturnType<typeof loadLines>>[number];

type OrderRow = typeof orders.$inferSelect;

const paymentFeeRule = (order: OrderRow): { bps: number } | { fixed: number } => {
  const pay = readOrderTallabyPay(order.metadata);
  const unpaid = order.paymentStatus === "pending" || order.paymentStatus === "failed" || order.paymentStatus === null;
  return pay?.feePayer === "customer" && unpaid && order.paymentMethod === "online_payment"
    ? { bps: pay.feeBps }
    : { fixed: toPiastres(order.paymentFeeAmount) };
};

const storedAmounts = (order: OrderRow) => ({
  subtotal: toPiastres(order.subtotal),
  shipping: toPiastres(order.shippingCost),
  tax: toPiastres(order.tax),
  discount: toPiastres(order.discountAmount),
  paymentFee: toPiastres(order.paymentFeeAmount),
  total: toPiastres(order.totalAmount),
});

const storedDeposit = (order: OrderRow): StoredDeposit | null =>
  order.depositAmount != null && isDepositStatus(order.depositStatus)
    ? { amount: toPiastres(order.depositAmount), percent: order.depositPercent, status: order.depositStatus }
    : null;

const isDepositPaidByCard = (order: OrderRow) =>
  order.depositStatus === "paid" && asRecord(order.metadata).depositPaidVia === "gateway";

/** A deposit can still be waited for: nothing left, and the order is open. */
const canWaitForDeposit = (order: OrderRow, flow: SellerOrderFlow) =>
  (order.status === "pending" || order.status === "confirmed") && ["new", "to_ship", "awaiting_deposit"].includes(flow.stage);

const isMoneyIn = (order: OrderRow, flow: SellerOrderFlow) => isOrderMoneyIn(order, flow.prepaid);

export type OrderEditData = {
  orderId: string;
  version: string;
  storeId: string | null;
  currency: string;
  /** False: no store of its own, or digital only. */
  addProducts: boolean;
  lines: {
    id: string;
    name: string;
    variantName: string | null;
    image: string | null;
    quantity: number;
    price: number;
    fixedQuantity: boolean;
    removable: boolean;
  }[];
  shipping: number;
  tax: number;
  discount: number;
  /** The total was typed by hand before: its value without the online payment fee. */
  typedTotal: number | null;
  fee: { bps: number } | { fixed: number };
  total: number;
  deposit: StoredDeposit | null;
  depositPaidByCard: boolean;
  isCod: boolean;
  canWaitForDeposit: boolean;
  canEditDeposit: boolean;
  /** Money already came in for the order. */
  moneyIn: boolean;
  /** A shipping company already has the order and its cash amount. */
  withCarrier: boolean;
  edits: OrderEditEntry[];
};

type EditResult<T> = ({ success: true } & T) | { success: false; error: OrderEditErrorKey; product?: string };

function failure(error: unknown): { success: false; error: OrderEditErrorKey; product?: string } {
  if (error instanceof OrderEditError) return { success: false, error: error.key, ...(error.product && { product: error.product }) };
  if (error instanceof SellerOrderActionError) return { success: false, error: "notFound" };
  throw error;
}

/** Everything the edit form shows. Amounts in piastres. */
export async function loadOrderEdit(actor: OrderEditActor, orderId: string): Promise<EditResult<{ data: OrderEditData }>> {
  try {
    const { flow, supplier } = await loadSellerOrder(orderId, actor.sellerId, actor.storeId ?? undefined);
    assertEditable(flow);
    if (supplier === "held") throw new OrderEditError("atSupplier");
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) throw new OrderEditError("notFound");
    const moneyIn = isMoneyIn(order, flow);
    if (moneyIn && !actor.canRefund) throw new OrderEditError("forbidden");
    const [lines, carriers] = await Promise.all([
      loadLines(db, orderId),
      db.select({ carrier: shipments.carrier, externalId: shipments.externalId, status: shipments.status }).from(shipments).where(eq(shipments.orderId, orderId)),
    ]);
    // Another seller's lines are never shown, even on a digital order.
    if (lines.some(({ item }) => item.sellerId !== actor.sellerId)) throw new OrderEditError("readOnly");
    const amounts = storedAmounts(order);
    return {
      success: true,
      data: {
        orderId,
        version: order.updatedAt ?? "",
        storeId: order.storeId,
        currency: order.currency || "EGP",
        addProducts: Boolean(order.storeId) && !order.isDigitalOnly,
        lines: lines.map(({ item, image, fixedQuantity, removable }) => ({
          id: item.id,
          name: item.productName,
          variantName: item.variantName,
          image,
          quantity: item.quantity,
          price: toPiastres(item.price),
          fixedQuantity,
          removable,
        })),
        shipping: amounts.shipping,
        tax: amounts.tax,
        discount: amounts.discount,
        typedTotal: storedOrderExtra(amounts) !== 0 ? amounts.total - amounts.paymentFee : null,
        fee: paymentFeeRule(order),
        total: amounts.total,
        deposit: storedDeposit(order),
        depositPaidByCard: isDepositPaidByCard(order),
        isCod: order.paymentMethod === "cash_on_delivery",
        canWaitForDeposit: canWaitForDeposit(order, flow),
        canEditDeposit: actor.canRefund,
        moneyIn,
        withCarrier: carriers.some((row) => row.status !== "cancelled" && Boolean(row.externalId || row.carrier === "bosta" || row.carrier === "wassalha")),
        edits: readOrderEdits(order.metadata),
      },
    };
  } catch (error) {
    return failure(error);
  }
}

type NewLine = Extract<OrderEditInput["lines"][number], { productId: string }>;

/** A product the seller adds: theirs, active, in the order's store, not digital. Names and stock rows come from here, never the form. */
async function resolveNewLine(tx: Tx, order: OrderRow & { storeId: string }, sellerId: string, line: NewLine, locale: "ar" | "en") {
  const [product] = await tx
    .select()
    .from(products)
    .where(and(eq(products.id, line.productId), eq(products.sellerId, sellerId), eq(products.status, "active"), isNull(products.deletedAt)))
    .limit(1);
  if (!product || !(await storeSellsProduct(order.storeId, line.productId, tx))) throw new OrderEditError("productUnavailable");

  const translations = await tx
    .select({ locale: productTranslations.locale, title: productTranslations.title })
    .from(productTranslations)
    .where(eq(productTranslations.productId, product.id));
  const productName = pickProductTitle(translations, locale, product.sku, product.id);
  if (product.productType === "digital") throw new OrderEditError("digitalProduct", productName);

  const variants = await tx.select().from(productVariants).where(eq(productVariants.productId, product.id));
  const variant = line.variantId ? variants.find((row) => row.id === line.variantId) : null;
  if (line.variantId ? !variant : variants.length > 0) throw new OrderEditError("productUnavailable", productName);

  let bundleItems: BundleSnapshotItem[] | null = null;
  if (product.isBundle) {
    const items = (await loadBundleItems(order.storeId, [product.id], { q: tx, locale })).get(product.id);
    if (!items || bundleOrderProblem(order.storeId, items)) throw new OrderEditError("productUnavailable", productName);
    bundleItems = bundleSnapshot(items);
  }

  return {
    product,
    values: {
      productId: product.id,
      variantId: variant?.id ?? null,
      sku: variant?.sku || product.sku || "",
      productName,
      variantName: formatVariantTitleFromCart(variant),
      preorderShipsAt: preorderSnapshotDate(product),
      isPreorder: product.preorderEnabled === true,
      bundleItems,
      condition: product.condition,
      fulfillmentType: product.fulfillmentType,
    },
  };
}

/** How the customer can pay a deposit asked for now: the store's own methods today, as checkout saves them. */
async function depositPaymentMetadata(tx: Tx, storeId: string, sellerId: string): Promise<Record<string, unknown>> {
  const [store] = await tx
    .select({ settings: stores.settings })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId)))
    .limit(1);
  if (!store) throw new OrderEditError("notFound");
  const settings = asRecord(store.settings);
  const { gateway, transfers } = storefrontCheckoutMethods(
    parseStorePayments(settings.payments),
    await getStorefrontGateway(storeId, sellerId, tx),
    parseStoreCurrency(settings).currency,
  );
  const tallabyPay =
    gateway?.provider === "tallaby_pay" ? storeGatewayOrderMetadata(gateway, await getTallabyPaySettings(tx)).tallabyPay : undefined;
  return {
    deposit: {
      ...(gateway && { gateway: { provider: gateway.provider, integrationId: gateway.integrationId } }),
      transfers: Object.values(transfers),
    },
    ...(tallabyPay && { tallabyPay }),
  };
}

/** Takes what the order needs more of and puts back what it needs less of. */
async function moveStockDifference(
  tx: Tx,
  before: readonly LoadedLine[],
  after: readonly { productId: string; variantId: string | null; quantity: number; bundleItems: unknown; productName: string }[],
  context: { orderId: string; actorId: string; storeId: string | null },
): Promise<StockResult[]> {
  const difference = mergeStockLines([
    ...after.flatMap(orderLineStockLines),
    ...before.flatMap(({ item }) => orderLineStockLines(item)).map((line) => ({ ...line, quantity: -line.quantity })),
  ]);
  let take = toStockLines(difference.filter((line) => line.quantity > 0));
  const giveBack = toStockLines(difference.filter((line) => line.quantity < 0).map((line) => ({ ...line, quantity: -line.quantity })));

  // A variant with no stock number isn't counted: nothing to take.
  const variantIds = take.filter((line) => line.kind === "variant").map((line) => line.id);
  if (variantIds.length > 0) {
    const uncounted = await tx
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(and(inArray(productVariants.id, variantIds), isNull(productVariants.stock)));
    const skip = new Set(uncounted.map((row) => row.id));
    take = take.filter((line) => !(line.kind === "variant" && skip.has(line.id)));
  }

  const stockContext = { reason: "edit" as const, ...context };
  try {
    const taken = await decrementStock(tx, take, stockContext);
    return [...taken, ...(await restoreStock(tx, giveBack, stockContext))];
  } catch (error) {
    if (!(error instanceof InsufficientStockError)) throw error;
    throw new OrderEditError("insufficientStock", stockResultSource(after, error.id)?.line.productName);
  }
}

export async function saveOrderEdit(
  actor: OrderEditActor,
  input: OrderEditInput,
  effects: { invalidate: (invalidation: CacheInvalidation) => void | Promise<void> },
): Promise<EditResult<{ total: string }>> {
  try {
    const { flow } = await loadSellerOrder(input.orderId, actor.sellerId, actor.storeId ?? undefined);
    assertEditable(flow);
    const saved = await db.transaction((tx) => saveInTransaction(tx, actor, input, flow));
    if (saved.stock.length > 0) await effects.invalidate(saved.invalidation);
    return { success: true, total: saved.total };
  } catch (error) {
    return failure(error);
  }
}

async function saveInTransaction(tx: Tx, actor: OrderEditActor, input: OrderEditInput, flow: SellerOrderFlow) {
  const { sellerId } = actor;
  const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
  if (!order) throw new OrderEditError("notFound");
  // Same version as the form, so the flow read a moment ago is still true too.
  if ((order.updatedAt ?? "") !== input.version) throw new OrderEditError("changed");
  if (await isAtSupplier(tx, order.id)) throw new OrderEditError("atSupplier");
  if (isMoneyIn(order, flow) && !actor.canRefund) throw new OrderEditError("forbidden");

  const before = await loadLines(tx, order.id);
  if (before.length === 0 || before.some(({ item }) => item.sellerId !== sellerId)) throw new OrderEditError("readOnly");

  /* Lines */
  const byId = new Map(before.map((line) => [line.item.id, line]));
  const keptIds = input.lines.flatMap((line) => ("id" in line ? [line.id] : []));
  if (new Set(keptIds).size !== keptIds.length || keptIds.some((id) => !byId.has(id))) throw new OrderEditError("changed");
  for (const line of before) {
    const next = input.lines.find((row) => "id" in row && row.id === line.item.id);
    if (next ? line.fixedQuantity && next.quantity !== line.item.quantity : !line.removable) {
      throw new OrderEditError("lineLocked", line.item.productName);
    }
  }
  const adds = input.lines.some((line) => !("id" in line));
  if (adds && (!order.storeId || order.isDigitalOnly)) throw new OrderEditError("productUnavailable");
  let locale: "ar" | "en" = "ar";
  if (adds) {
    const [store] = await tx.select({ locale: stores.defaultLocale }).from(stores).where(eq(stores.id, order.storeId!)).limit(1);
    if (store?.locale === "en") locale = "en";
  }

  const resolved: {
    existing: LoadedLine | null;
    added: Awaited<ReturnType<typeof resolveNewLine>> | null;
    quantity: number;
    price: number;
    productId: string;
    variantId: string | null;
    bundleItems: unknown;
    productName: string;
  }[] = [];
  for (const line of input.lines) {
    const existing = "id" in line ? byId.get(line.id)! : null;
    const added = "id" in line ? null : await resolveNewLine(tx, { ...order, storeId: order.storeId! }, sellerId, line, locale);
    const source = existing?.item ?? added!.values;
    resolved.push({
      existing,
      added,
      quantity: line.quantity,
      price: line.price,
      productId: source.productId,
      variantId: source.variantId,
      bundleItems: source.bundleItems,
      productName: source.productName,
    });
  }

  /* Amounts */
  const previous = storedAmounts(order);
  const feeRule = paymentFeeRule(order);
  const totals = orderEditTotals({
    lines: resolved,
    shipping: input.shipping,
    tax: previous.tax,
    discount: input.discount,
    typedTotal: input.total,
    fee: feeRule,
  });
  if (isOrderEditTotalTooLarge(totals)) throw new OrderEditError("tooLarge");
  const lineDiscounts = editedLineDiscounts({
    lines: resolved.map((line) => ({ subtotal: line.quantity * line.price, discount: toPiastres(line.existing?.item.discountAmount) })),
    previousLineDiscount: before.reduce((sum, { item }) => sum + toPiastres(item.discountAmount), 0),
    previousDiscount: previous.discount,
    discount: totals.discount,
  });
  const lineTotals = resolved.map((line, index) => line.quantity * line.price - lineDiscounts[index]!);
  // Tallaby's fee stays what it was when the order was placed: the same amount, spread on the new lines.
  const lineFees = splitByWeight(before.reduce((sum, { item }) => sum + toPiastres(item.commissionAmount), 0), lineTotals);
  const foreignOrder = (order.currency || "EGP") !== "EGP";

  /* Deposit */
  const currentDeposit = storedDeposit(order);
  const deposit = editedDeposit({
    current: currentDeposit,
    paidByCard: isDepositPaidByCard(order),
    next: input.deposit,
    total: totals.total,
    isCod: order.paymentMethod === "cash_on_delivery",
    canWait: canWaitForDeposit(order, flow),
  });
  if (!deposit.ok) throw new OrderEditError(deposit.error);
  if (deposit.changed && !actor.canRefund) throw new OrderEditError("forbidden");

  /* Stock: only while the order holds it. Its place after a refund is unknown, so it stays. */
  const holdsStock = !order.isTest && flow.stage !== "refund" && !isStockOnShelf(flow.stage, order.metadata);
  const stock = holdsStock
    ? await moveStockDifference(tx, before, resolved, { orderId: order.id, actorId: actor.actorId, storeId: order.storeId })
    : [];

  /* Writes */
  const now = new Date().toISOString();
  const removed = before.filter((line) => !keptIds.includes(line.item.id)).map((line) => line.item.id);
  const sibling = before[0]!.item;
  for (const [index, line] of resolved.entries()) {
    const amounts = {
      quantity: line.quantity,
      price: piastresText(line.price),
      subtotal: piastresText(line.quantity * line.price),
      discountAmount: piastresText(lineDiscounts[index]!),
      total: piastresText(lineTotals[index]!),
      commissionAmount: piastresText(lineFees[index]!),
      sellerEarning: piastresText(foreignOrder ? lineTotals[index]! : Math.max(0, lineTotals[index]! - lineFees[index]!)),
      updatedAt: now,
    };
    if (line.existing) {
      await tx.update(orderItems).set(amounts).where(and(eq(orderItems.id, line.existing.item.id), eq(orderItems.orderId, order.id)));
      continue;
    }
    const { platformFee } = asRecord(sibling.metadata);
    await tx.insert(orderItems).values({
      ...line.added!.values,
      ...amounts,
      orderId: order.id,
      sellerId,
      commissionRate: sibling.commissionRate,
      // The fee charge reads the placement snapshot on every line.
      metadata: platformFee === undefined ? null : { platformFee },
      currency: order.currency,
      // The new line is where the order is.
      status: sibling.status,
      shippedAt: sibling.shippedAt,
      deliveredAt: sibling.deliveredAt,
      cancelledAt: sibling.cancelledAt,
    });
  }
  if (removed.length > 0) {
    await tx.delete(orderItems).where(and(eq(orderItems.orderId, order.id), inArray(orderItems.id, removed)));
  }

  const metadata = asRecord(order.metadata);
  const entry: OrderEditEntry = {
    at: now,
    by: actor.actorId,
    previousTotal: piastresText(previous.total),
    newTotal: piastresText(totals.total),
    manualTotal: input.total !== null,
    source: "seller",
    before: {
      subtotal: piastresText(previous.subtotal),
      shipping: piastresText(previous.shipping),
      discount: piastresText(previous.discount),
      deposit: currentDeposit ? piastresText(currentDeposit.amount) : null,
      lines: before.map(({ item }) => ({
        name: [item.productName, item.variantName].filter(Boolean).join(" · "),
        quantity: item.quantity,
        price: item.price,
      })),
    },
  };
  const next: Record<string, unknown> = { ...metadata, priceEdits: appendOrderEdit(metadata, entry) };
  if ("bps" in feeRule) next.tallabyPay = { ...asRecord(metadata.tallabyPay), customerFeePiastres: totals.paymentFee };
  if (deposit.changed) {
    if (deposit.deposit?.status === "paid") next.depositPaidVia = "transfer";
    else delete next.depositPaidVia;
    if (deposit.deposit && !currentDeposit && order.storeId) {
      Object.assign(next, await depositPaymentMetadata(tx, order.storeId, sellerId));
      // The customer gets the full 48 hours from now, however old the order is.
      next.depositRequestedAt = now;
    }
  }

  await tx
    .update(orders)
    .set({
      subtotal: piastresText(totals.subtotal),
      shippingCost: piastresText(totals.shipping),
      discountAmount: piastresText(totals.discount),
      discounts: editedDiscountLines(order.discounts ?? [], totals.discount),
      totalAmount: piastresText(totals.total),
      paymentFeeAmount: piastresText(totals.paymentFee),
      metadata: next,
      updatedAt: now,
      ...(deposit.changed && {
        depositAmount: deposit.deposit ? piastresText(deposit.deposit.amount) : null,
        depositPercent: deposit.deposit?.percent ?? null,
        depositStatus: deposit.deposit?.status ?? null,
        depositPaidAt: deposit.deposit?.status === "paid" ? (order.depositPaidAt ?? now) : null,
      }),
    })
    .where(eq(orders.id, order.id));

  return { stock, total: piastresText(totals.total), invalidation: stockInvalidation(stock, before, resolved, order, sellerId) };
}

/** The product caches whose stock moved. A bundle item's category and brand aren't loaded: its product and store tags cover it. */
function stockInvalidation(
  stock: readonly StockResult[],
  before: readonly LoadedLine[],
  after: readonly { existing: LoadedLine | null; added: Awaited<ReturnType<typeof resolveNewLine>> | null; productId: string; variantId: string | null; quantity: number; bundleItems: unknown }[],
  order: OrderRow,
  sellerId: string,
): CacheInvalidation {
  const lines = [
    ...before.map((line) => ({ ...line.item, storeId: line.productStoreId, categoryId: line.categoryId, brandId: line.brandId })),
    ...after.flatMap((line) =>
      line.added ? [{ ...line, storeId: line.added.product.storeId, categoryId: line.added.product.categoryId, brandId: line.added.product.brandId }] : [],
    ),
  ];
  return invalidateProductInventory(
    stock.flatMap((result) => {
      const source = stockResultSource(lines, result.id);
      if (!source) return [];
      return [
        {
          snapshot: {
            id: source.productId,
            sellerId,
            storeId: source.line.storeId ?? order.storeId ?? null,
            categoryId: source.bundleItem ? null : (source.line.categoryId ?? null),
            brandId: source.bundleItem ? null : (source.line.brandId ?? null),
          },
          stockBoundaryCrossed: result.stockBoundaryCrossed,
        },
      ];
    }),
  );
}
