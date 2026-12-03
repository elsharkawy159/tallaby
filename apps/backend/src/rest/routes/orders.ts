import { listOrdersInputSchema, listOrdersOutputSchema, orderSchema, runOrderActionInputSchema, runOrderActionOutputSchema, type RunOrderActionInput } from "@workspace/lib/store-api";
import { getOrder, listOrders, runOrderAction } from "@workspace/lib/store-api/server";
import { dataOf, defineRoute, hideText, strictInput } from "../route";

/** Orders (ROADMAP.md F-17a). The order's customer details are masked by the service when the key has no customers.read. */

const TAG = "Orders";
const ID = "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55";

const exampleSummary = {
  id: ID,
  number: "TLB-10042",
  status: "new",
  paymentStatus: "pending",
  paymentMethod: "cash_on_delivery",
  source: "storefront",
  isTest: false,
  currency: "EGP",
  total: "409.00",
  itemCount: 1,
  customer: { name: "M***", phone: "***78", email: null, masked: true },
  allowedActions: ["confirm", "cancel"],
  createdAt: "2026-12-03T09:30:00.000Z",
  updatedAt: "2026-12-03T09:30:00.000Z",
};

const exampleOrder = {
  ...exampleSummary,
  items: [
    {
      id: "0a4e6c1b-9f37-4d25-8b6a-7e1c3d5f2a08",
      productId: "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
      variantId: null,
      name: "Cotton shirt",
      variantName: null,
      sku: "SHIRT-01",
      quantity: 1,
      unitPrice: "349.00",
      total: "349.00",
      preorderShipsAt: null,
      bundleItems: null,
      customerAnswers: null,
    },
  ],
  subtotal: "349.00",
  shippingCost: "60.00",
  discount: "0.00",
  paymentFee: "0.00",
  couponCode: null,
  deposit: null,
  address: { line: null, city: null, governorate: "Cairo", country: "EG", instructions: null },
  customerNote: null,
  shipment: null,
  viewOnly: null,
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
};

export const orderRoutes = [
  defineRoute({
    method: "GET",
    path: "/orders",
    operationId: "listOrders",
    tag: TAG,
    summary: "List orders",
    description: "The store's orders, newest first. To keep a copy in sync, send `updatedSince`: then they come in the order they changed.",
    scope: "store.read",
    query: strictInput(listOrdersInputSchema),
    response: listOrdersOutputSchema,
    examples: { response: { data: [exampleSummary], nextCursor: null } },
    logArgs: ({ raw }) => hideText(raw.query, "search"),
    run: async (ctx, { raw }) => ({ body: await listOrders(ctx, raw.query) }),
  }),
  defineRoute({
    method: "GET",
    path: "/orders/{id}",
    operationId: "getOrder",
    tag: TAG,
    summary: "Get an order",
    description: "One order with this store's items, the address, the delivery and the actions that work on it now.",
    scope: "store.read",
    response: dataOf(orderSchema),
    examples: { response: { data: exampleOrder } },
    run: async (ctx, { id }) => ({ body: { data: await getOrder(ctx, { orderId: id }) } }),
  }),
  defineRoute({
    method: "POST",
    path: "/orders/{id}/actions",
    operationId: "runOrderAction",
    tag: TAG,
    summary: "Move an order on",
    description:
      "Does one of the order's `allowedActions`, with everything the dashboard does: stock, emails and delivery. Any other action is refused with 409. Cancelling or refunding a paid order is done in the dashboard.",
    scope: "orders.write",
    body: strictInput(runOrderActionInputSchema, "orderId"),
    response: dataOf(runOrderActionOutputSchema),
    examples: {
      request: { action: "confirm" },
      response: { data: { orderId: ID, action: "confirm", order: { ...exampleOrder, status: "to_ship", allowedActions: ["ship", "cancel"] } } },
    },
    logArgs: ({ raw }) => hideText(raw.body, "reason"),
    run: async (ctx, { id, raw }) => {
      const { data, invalidation } = await runOrderAction(ctx, { ...raw.body, orderId: id } as RunOrderActionInput);
      // The order can hold the customer's details: only its id is kept for a repeat.
      return { body: { data }, ref: { orderId: id, action: data.action }, invalidation };
    },
    replay: async (ctx, ref) => ({ data: { orderId: ref.orderId, action: ref.action, order: await getOrder(ctx, { orderId: String(ref.orderId) }) } }),
  }),
];
