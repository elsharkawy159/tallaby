import { z } from "zod";
import { agentListStoreCategories, agentSearchCategories, type AgentProductContext } from "@workspace/lib/products/agent/server";
import { dataOf, defineRoute, type RestContext } from "../route";

/** The store's own categories and Tallaby's list (ROADMAP.md F-17a). */

const TAG = "Categories";

const contextFor = (ctx: RestContext): AgentProductContext => ({
  sellerId: ctx.sellerId,
  userId: ctx.userId,
  sellerStatus: ctx.sellerStatus,
  storeId: ctx.storeId,
});

const storeCategorySchema = z.object({
  id: z.string().describe("Use it as `storeCategoryId` on a product."),
  name: z.string(),
  nameAr: z.string().nullable(),
  parentId: z.string().nullable().describe("The category it sits directly in; null for a main category."),
  parentName: z.string().nullable(),
  path: z.array(z.string()).describe("The names from its main category down to itself."),
  pathAr: z.array(z.string()).describe("The same in Arabic; the other name where there is no Arabic one."),
  platformCategoryId: z.string().nullable().describe("The Tallaby category it was made from, if any."),
  products: z.number().int().describe("Products directly in it."),
});

const platformCategorySchema = z.object({
  id: z.string().describe("Use it as `categoryId` on a product."),
  name: z.string().nullable(),
  nameAr: z.string().nullable(),
  parent: z.string().nullable(),
  parentAr: z.string().nullable(),
});

export const categoryRoutes = [
  defineRoute({
    method: "GET",
    path: "/categories",
    operationId: "listCategories",
    tag: TAG,
    summary: "List the store's categories",
    description: "The categories the seller made, at most 1000, up to 5 levels deep: each category, then everything inside it. All of them in one answer.",
    scope: "store.read",
    response: dataOf(z.array(storeCategorySchema)),
    examples: {
      response: {
        data: [
          {
            id: "5f0b6b0a-6a3a-4c0e-8f5c-3f1c2b7d9e01",
            name: "Men",
            nameAr: "رجالي",
            parentId: null,
            parentName: null,
            path: ["Men"],
            pathAr: ["رجالي"],
            platformCategoryId: null,
            products: 12,
          },
        ],
      },
    },
    run: async (ctx) => {
      const rows = await agentListStoreCategories(contextFor(ctx));
      return {
        body: {
          data: rows.map((row) => ({
            id: row.id,
            name: row.name,
            nameAr: row.nameAr,
            parentId: row.parentId,
            parentName: row.parentName,
            path: row.path,
            pathAr: row.pathAr,
            platformCategoryId: row.tallabyCategoryId,
            products: row.products,
          })),
        },
      };
    },
  }),
  defineRoute({
    method: "GET",
    path: "/platform-categories",
    operationId: "searchPlatformCategories",
    tag: TAG,
    summary: "Search Tallaby's categories",
    // Physical only: the API makes no digital products, and refuses a digital category on the ones it makes.
    description: "Every product needs one of these as `categoryId`. The 15 best matches, in Arabic or English; pick the most exact one. Only categories of physical products, the kind the API adds.",
    scope: "store.read",
    query: z.strictObject({
      search: z.string().trim().min(1).max(80).describe("Words in Arabic or English, such as mugs or أكواب."),
    }),
    response: dataOf(z.array(platformCategorySchema)),
    examples: {
      response: {
        data: [{ id: "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11", name: "Shirts", nameAr: "قمصان", parent: "Fashion", parentAr: "أزياء" }],
      },
    },
    run: async (ctx, { query }) => ({ body: { data: await agentSearchCategories(contextFor(ctx), query.search, "physical") } }),
  }),
];
