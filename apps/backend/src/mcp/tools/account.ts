import { z } from "zod";
import { and, db, eq, inArray, isNull, products, sql, stores } from "@workspace/db";
import { parseStoreCurrency } from "@workspace/lib";
import { storeUrl } from "@workspace/lib/storefront";
import type { AgentActor } from "@workspace/lib/agents";
import { productInStoreOf } from "@workspace/lib/stores/scope/server";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { defineTool, READ } from "../tool";

async function grantedStores(actor: AgentActor, catalogSplit: boolean) {
  if (!actor.storeIds.length) return [];
  // What each store shows, by the shared rule (F-87c): before the split its mode and picks, after it its own products.
  return db
    .select({
      id: stores.id,
      name: stores.name,
      subdomain: stores.subdomain,
      isPrimary: stores.isPrimary,
      status: stores.status,
      siteStatus: stores.siteStatus,
      catalogMode: stores.catalogMode,
      defaultLocale: stores.defaultLocale,
      settings: stores.settings,
      // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
      products: sql<number>`${sql`(
        SELECT count(*)::int FROM ${products}
        WHERE ${products.deletedAt} IS NULL AND ${products.purgedAt} IS NULL
          AND ${productInStoreOf(sql`${stores.id}`, { catalogSplit, scope: "shown" })}
      )`}`,
    })
    .from(stores)
    .where(and(eq(stores.sellerId, actor.sellerId), inArray(stores.id, actor.storeIds), isNull(stores.deletedAt)))
    .orderBy(sql`${stores.isPrimary} DESC`, stores.createdAt);
}

export const accountTools = [
  defineTool({
    name: "whoami",
    title: "Who am I connected as",
    description: "The Tallaby account this assistant is connected to: what it is allowed to do (scopes) and how many stores it can use.",
    input: z.object({}).strict(),
    output: z.object({ assistant: z.string(), scopes: z.array(z.string()), allStores: z.boolean(), storeCount: z.number(), canPublishProducts: z.boolean() }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (_args, actor) => ({
      data: {
        assistant: actor.clientLabel,
        scopes: actor.scopes,
        allStores: actor.allStores,
        storeCount: actor.storeIds.length,
        canPublishProducts: actor.sellerStatus === "approved",
      },
    }),
  }),

  defineTool({
    name: "list_stores",
    title: "List my stores",
    description:
      "The stores this assistant may manage, with their id (pass it as storeId to every other tool), name, web address, currency and how many products each shows. Call this first.",
    input: z.object({}).strict(),
    output: z.object({
      stores: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          url: z.string(),
          primary: z.boolean(),
          status: z.string().describe("Only an active store can be changed."),
          website: z.string().describe("published: live. draft: never published. unpublished: the seller turned it off."),
          catalog: z.string(),
          currency: z.string().describe("Of every price and amount in this store, such as EGP or SAR."),
          defaultLanguage: z.string(),
          products: z.number(),
        }),
      ),
    }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (_args, actor) => {
      const catalogSplit = await isSwitchOn("stores_catalog_split");
      const rows = await grantedStores(actor, catalogSplit);
      return {
        data: {
          stores: rows.map((s) => ({
            id: s.id,
            name: s.name,
            url: storeUrl(s.subdomain),
            primary: s.isPrimary,
            status: s.status,
            website: s.siteStatus,
            catalog: catalogSplit ? "its own products" : s.catalogMode === "selected" ? "selected products only" : "all products",
            currency: parseStoreCurrency(s.settings).currency,
            defaultLanguage: s.defaultLocale,
            products: s.products,
          })),
        },
      };
    },
  }),
];
