import { getOverviewInputSchema, overviewSchema, storeInfoSchema } from "@workspace/lib/store-api";
import { getOverview, getStoreInfo } from "@workspace/lib/store-api/server";
import { dataOf, defineRoute, strictInput } from "../route";

/** The store and its numbers (ROADMAP.md F-17a). */

const TAG = "Store";

export const storeRoutes = [
  defineRoute({
    method: "GET",
    path: "/store",
    operationId: "getStore",
    tag: TAG,
    summary: "Get the store",
    description: "The store this key belongs to: name, address, currency, contact details and whether it is live. A good first call to check a key.",
    scope: "store.read",
    response: dataOf(storeInfoSchema),
    examples: {
      response: {
        data: {
          id: "3e1d7a52-6f0b-4a8e-9b1c-5d2f8e7a4c90",
          name: "Example store",
          url: "https://example.mytallaby.com",
          subdomain: "example",
          customDomain: null,
          description: "Cotton clothes, made in Egypt.",
          category: { ar: "أزياء", en: "Fashion" },
          currency: "EGP",
          defaultLanguage: "ar",
          timeZone: "Africa/Cairo",
          status: "active",
          website: "published",
          contact: { phone: "01000000000", whatsapp: null, email: "hello@example.com" },
          createdAt: "2026-10-01T08:00:00.000Z",
        },
      },
    },
    run: async (ctx) => ({ body: { data: await getStoreInfo(ctx) } }),
  }),
  defineRoute({
    method: "GET",
    path: "/overview",
    operationId: "getOverview",
    tag: TAG,
    summary: "Get the store's numbers",
    description: "Orders and sales between two days and the same number of days before, where the orders are now, the best products and what is running out.",
    scope: "store.read",
    query: strictInput(getOverviewInputSchema),
    response: dataOf(overviewSchema),
    examples: {
      response: {
        data: {
          from: "2026-11-04",
          to: "2026-12-03",
          currency: "EGP",
          orders: 42,
          sales: "14658.00",
          previous: { orders: 30, sales: "10470.00" },
          ordersByStatus: [
            { status: "new", orders: 5 },
            { status: "delivered", orders: 31 },
          ],
          bestProducts: [{ productId: "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", title: "Cotton shirt", units: 21, orders: 19, sales: "7329.00" }],
          lowStock: { count: 0, items: [] },
        },
      },
    },
    run: async (ctx, { raw }) => ({ body: { data: await getOverview(ctx, raw.query) } }),
  }),
];
