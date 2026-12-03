import { listCustomersInputSchema, listCustomersOutputSchema } from "@workspace/lib/store-api";
import { listCustomers } from "@workspace/lib/store-api/server";
import { defineRoute, strictInput } from "../route";

/** Customers (ROADMAP.md F-17a). */

export const customerRoutes = [
  defineRoute({
    method: "GET",
    path: "/customers",
    operationId: "listCustomers",
    tag: "Customers",
    summary: "List customers",
    description: "People who ordered from this store, last order first, with how many orders they received or refused. Personal data: keep it safe.",
    scope: "customers.read",
    query: strictInput(listCustomersInputSchema),
    response: listCustomersOutputSchema,
    examples: {
      response: {
        data: [
          {
            id: "p:01000000000",
            name: "Mona Ali",
            phone: "01000000000",
            email: null,
            governorate: "Cairo",
            city: "Nasr City",
            orders: 3,
            delivered: 2,
            refused: 0,
            cancelled: 0,
            deliveryRate: 100,
            totalSpent: "1047.00",
            currency: "EGP",
            firstOrderAt: "2026-10-12T17:05:00.000Z",
            lastOrderAt: "2026-12-03T09:30:00.000Z",
          },
        ],
        nextCursor: null,
      },
    },
    // A search here is a name or a phone: the activity log keeps only that there was one.
    logArgs: ({ raw }) => ({ ...raw.query, ...(raw.query.search === undefined ? {} : { search: "…" }) }),
    run: async (ctx, { raw }) => ({ body: await listCustomers(ctx, raw.query) }),
  }),
];
