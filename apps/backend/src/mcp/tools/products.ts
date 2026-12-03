import { z } from "zod";
import { mergeInvalidations, type CacheInvalidation } from "@workspace/cache/invalidate";
import { logServerError } from "@workspace/db/log";
import type { AgentActor } from "@workspace/lib/agents";
import {
  agentCreateProductSchema,
  agentProductIdsSchema,
  agentProductRefSchema,
  agentSearchCategoriesSchema,
  agentSearchProductsSchema,
  agentSetProductStatusSchema,
  agentStoreRefSchema,
  agentUpdateProductSchema,
} from "@workspace/lib/products/agent";
import {
  agentCreateProduct,
  agentGetProduct,
  agentListStoreCategories,
  agentRestoreProducts,
  agentSearchCategories,
  agentSearchProducts,
  agentSetProductStatus,
  agentTrashProducts,
  agentUpdateProduct,
  AgentProductError,
  type AgentProductContext,
} from "@workspace/lib/products/agent/server";
import { importProductImages } from "../images";
import { mapFew } from "../map-few.lib";
import { ADD, defineTool, orPreview, READ, REPLACE, type ToolPreview } from "../tool";

const contextFor = (actor: AgentActor, storeId: string): AgentProductContext => ({
  sellerId: actor.sellerId,
  userId: actor.userId,
  sellerStatus: actor.sellerStatus,
  storeId,
});

/**
 * A product of the store went live: a store that was never published, with a
 * chosen template, goes live with it (owner, 2026-11-17), as in the dashboard.
 * The seller and store come from the verified token and the store-in-grant
 * check (tool.ts); the publish checks the store against the seller again. It
 * never throws. The store's site purge joins the tool's cache broadcast.
 * Imported on first use: the site publish code (schema and templates) is
 * large, and most requests to this function never need it.
 */
async function storeGoesLive(
  actor: AgentActor,
  storeId: string,
  invalidation: CacheInvalidation,
): Promise<{ storeWentLive: boolean; invalidation: CacheInvalidation }> {
  try {
    const { publishNewStoreIfReady } = await import("@workspace/lib/store-sites/auto-publish");
    const result = await publishNewStoreIfReady(actor.sellerId, storeId, actor.userId);
    return result.published
      ? { storeWentLive: true, invalidation: mergeInvalidations(invalidation, result.invalidation) }
      : { storeWentLive: false, invalidation };
  } catch (error) {
    // The product write is done: a failed load must not fail the tool.
    logServerError("publish", "mcp auto-publish failed", { storeId }, error);
    return { storeWentLive: false, invalidation };
  }
}

const COPY_RULES =
  "Write every title and text in BOTH Arabic (simple Modern Standard Arabic) and English. Prices are numbers in the store's currency (see list_stores), and only the seller decides them.";

const writeFields = {
  productId: z.string(),
  status: z.string().describe("active: live on the store. draft: hidden."),
  slug: z.string().optional(),
  price: z.number().optional().describe("As saved: the store's rounding rule may have changed it."),
  compareAtPrice: z.number().nullable().optional(),
  storeWentLive: z.boolean().optional().describe("True: this put the store's website live for the first time. Tell the seller."),
};

const titled = z.object({ ar: z.string().nullable(), en: z.string().nullable() });

const PREVIEW_TITLES = 20;

/** The names behind the ids, so the seller agrees to products and not to numbers. */
async function previewProducts(actor: AgentActor, args: { storeId: string; productIds: string[] }, summary: (found: number) => string): Promise<ToolPreview> {
  const ids = [...new Set(args.productIds)];
  const found = await mapFew(ids, async (id) => {
    try {
      const product = await agentGetProduct(contextFor(actor, args.storeId), id);
      return [{ id, title: product.copy.ar?.title ?? product.copy.en?.title ?? "", status: product.status }];
    } catch (error) {
      if (error instanceof AgentProductError && error.code === "not_found") return [];
      throw error;
    }
  });
  const products = found.flat();
  if (products.length === 0) throw new AgentProductError("not_found", "None of these products is in this store.");
  return {
    summary: summary(products.length),
    details: { products: products.slice(0, PREVIEW_TITLES), count: products.length, notFound: ids.length - products.length },
  };
}

export const productTools = [
  defineTool({
    name: "search_products",
    title: "Search products",
    description:
      "Find products in a store by words in the Arabic or English name or by SKU, filtered by status (active, draft, trash), store category (a category includes every category inside it) or low stock. Returns compact rows; use get_product for the full details. Paged: pass nextCursor back as cursor.",
    input: agentSearchProductsSchema,
    output: z.object({
      items: z.array(
        z.looseObject({ id: z.string(), title: titled, status: z.string(), price: z.number(), stock: z.number().describe("Not meaningful when trackStock is false (unlimited)."), trackStock: z.boolean() }),
      ),
      total: z.number(),
      nextCursor: z.number().nullable(),
    }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (args, actor) => ({ data: await agentSearchProducts(contextFor(actor, args.storeId), args), storeId: args.storeId }),
  }),

  defineTool({
    name: "get_product",
    title: "Get a product",
    description:
      "Everything about one product: Arabic and English copy, price and compare-at price, stock, photos (public URLs), categories, variants with their ids, and its web address. Call this before update_product.",
    input: agentProductRefSchema,
    output: z.looseObject({ id: z.string(), status: z.string(), price: z.number(), images: z.array(z.string()), variants: z.array(z.looseObject({ id: z.string() })) }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (args, actor) => ({ data: await agentGetProduct(contextFor(actor, args.storeId), args.productId), storeId: args.storeId }),
  }),

  defineTool({
    name: "list_store_categories",
    title: "List store categories",
    description:
      "This store's own product categories (made by the seller and shown on the store), with ids for storeCategoryId and how many products are directly in each. A category can hold others, up to 5 levels: a main category has parentId null, any other has the parentId and parentName of the category it sits directly in, and path (pathAr in Arabic) lists the names from its main category down to itself; listed in tree order. A product goes in one category, at any level. Use only these ids in this store; storeCategoryName finds one by name (a main category first) or adds it as a new main category.",
    input: agentStoreRefSchema,
    output: z.object({ categories: z.array(z.looseObject({ id: z.string(), name: z.string(), parentId: z.string().nullable() })) }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (args, actor) => ({ data: { categories: await agentListStoreCategories(contextFor(actor, args.storeId)) }, storeId: args.storeId }),
  }),

  defineTool({
    name: "search_categories",
    title: "Search Tallaby categories",
    description:
      "Search Tallaby's category list in Arabic or English (e.g. \"mugs\", \"أكواب\"). Every product needs one of these as categoryId; pick the most specific match. Products you add are physical, so leave productKind out; pass productKind \"digital\" only to find a category for a digital product the seller set up in the dashboard.",
    input: agentSearchCategoriesSchema,
    output: z.object({ categories: z.array(z.looseObject({ id: z.string(), name: z.string().nullable(), nameAr: z.string().nullable() })) }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async (args, actor) => ({ data: { categories: await agentSearchCategories(contextFor(actor, args.storeId), args.query, args.productKind) }, storeId: args.storeId }),
  }),

  defineTool({
    name: "create_product",
    title: "Add a product",
    description: [
      "Add a new product to the store.",
      COPY_RULES,
      "Required: storeId, title {ar, en}, price, images (1–10 public https links to JPEG/PNG/WebP photos, up to 5 MB each; Tallaby downloads and stores them), and a categoryId from search_categories (or a storeCategoryId/storeCategoryName whose category Tallaby already knows).",
      "Optional: description and content (HTML or plain text) {ar, en}, bulletPoints {ar: [], en: []}, seo, compareAtPrice (the higher \"before\" price), quantity, trackStock (false = unlimited stock for digital, made-to-order or services: orders never count it), sku, variants (e.g. sizes and colours: each variant lists the same options in the same order, with its own price and stock), freeDelivery, weightGrams.",
      "With a photo the product goes live on the store at once; pass publish: false to keep it as a hidden draft. Show the seller what you will add first. Pass an idempotencyKey so a retry never adds the product twice.",
    ].join(" "),
    input: agentCreateProductSchema,
    output: z.object({ ...writeFields, replayed: z.boolean().optional().describe("True: this idempotencyKey already added it; nothing was added again.") }),
    scope: "products.write",
    write: true,
    annotations: { ...ADD, openWorldHint: true },
    run: async (args, actor) => {
      const created = await importProductImages(actor.sellerId, (upload) => agentCreateProduct(contextFor(actor, args.storeId), args, upload));
      const site = created.wentLive ? await storeGoesLive(actor, args.storeId, created.invalidation) : null;
      // The stored price: the store's price rounding rule (F-112b) may have changed what was sent.
      const data = { productId: created.productId, status: created.status, slug: created.slug, ...created.savedPrice, ...(site?.storeWentLive && { storeWentLive: true }) };
      return { data, storeId: args.storeId, resultRef: data, invalidation: site?.invalidation ?? created.invalidation };
    },
  }),

  defineTool({
    name: "update_product",
    title: "Edit a product",
    description: [
      "Change one product. Send only the fields to change. For many prices use change_prices; for stock alone use update_inventory.",
      COPY_RULES,
      "title, description, content and bulletPoints need both ar and en. images replaces the photo list: keep a photo by passing its URL from get_product, add one with a public https link. variants replaces the whole variant list: pass each existing variant's id (from get_product) to keep it, leave a variant out to delete it, [] removes all variants.",
      "A live product stays live and a draft stays a draft; use set_product_status to publish or hide. After many price edits in a row, the next one answers with a preview for confirm_action.",
    ].join(" "),
    input: agentUpdateProductSchema,
    output: orPreview(writeFields),
    scope: "products.write",
    write: true,
    annotations: { ...REPLACE, openWorldHint: true },
    // Prices one product at a time are a price change too: after many in a row the seller sees the next one first.
    bulk: {
      items: (args) => (args.price !== undefined || args.compareAtPrice !== undefined || args.variants ? 3 : 0),
      preview: async (args, actor) => {
        const product = await agentGetProduct(contextFor(actor, args.storeId), args.productId);
        return {
          summary: `Many prices changed in the last minutes, so this edit of "${product.copy.ar?.title ?? product.copy.en?.title ?? args.productId}" waits for the seller. change_prices changes many at once.`,
          details: {
            before: { price: product.price, compareAtPrice: product.compareAtPrice },
            after: { price: args.price ?? product.price, compareAtPrice: args.compareAtPrice === undefined ? product.compareAtPrice : args.compareAtPrice },
            fields: Object.keys(args).filter((key) => key !== "storeId" && key !== "productId"),
          },
        };
      },
    },
    run: async (args, actor) => {
      const updated = await importProductImages(actor.sellerId, (upload) => agentUpdateProduct(contextFor(actor, args.storeId), args, upload));
      // Only a legacy "pending" product goes live on an edit.
      const site = updated.wentLive ? await storeGoesLive(actor, args.storeId, updated.invalidation) : null;
      const data = { productId: updated.productId, status: updated.status, slug: updated.slug, ...updated.savedPrice, ...(site?.storeWentLive && { storeWentLive: true }) };
      return { data, storeId: args.storeId, resultRef: { productId: updated.productId, fields: Object.keys(args).filter((k) => k !== "storeId" && k !== "productId") }, invalidation: site?.invalidation ?? updated.invalidation };
    },
  }),

  defineTool({
    name: "set_product_status",
    title: "Publish or hide a product",
    description:
      "status \"active\" shows the product on the store (it needs at least one photo); \"draft\" hides it without deleting anything.",
    input: agentSetProductStatusSchema,
    output: z.object({ productId: z.string(), status: z.string(), changed: z.boolean(), storeWentLive: writeFields.storeWentLive }),
    scope: "products.write",
    write: true,
    annotations: { ...ADD, idempotentHint: true },
    run: async (args, actor) => {
      const out = await agentSetProductStatus(contextFor(actor, args.storeId), args.productId, args.status);
      const site = out.changed && out.status === "active" ? await storeGoesLive(actor, args.storeId, out.invalidation) : null;
      const data = { productId: args.productId, status: out.status, changed: out.changed, ...(site?.storeWentLive && { storeWentLive: true }) };
      return { data, storeId: args.storeId, resultRef: data, invalidation: site?.invalidation ?? out.invalidation };
    },
  }),

  defineTool({
    name: "trash_products",
    title: "Move products to Trash",
    description:
      "Moves up to 50 products to Trash: they disappear from the store and from shoppers' carts. The seller (or restore_products) can bring them back within 30 days. Ask the seller first. More than 10 answer with a preview for confirm_action.",
    input: agentProductIdsSchema,
    output: orPreview({ trashed: z.array(z.string()), notFound: z.array(z.string()) }),
    scope: "products.write",
    write: true,
    annotations: REPLACE,
    bulk: {
      items: (args) => new Set(args.productIds).size,
      preview: (args, actor) => previewProducts(actor, args, (n) => `Move ${n} products to Trash. They leave the store now and can come back for 30 days.`),
    },
    run: async (args, actor) => {
      const out = await agentTrashProducts(contextFor(actor, args.storeId), args.productIds);
      return {
        data: { trashed: out.trashed, notFound: args.productIds.filter((id) => !out.trashed.includes(id)) },
        storeId: args.storeId,
        resultRef: { trashed: out.trashed },
        invalidation: out.invalidation,
      };
    },
  }),

  defineTool({
    name: "restore_products",
    title: "Restore products from Trash",
    description: "Brings products back from Trash with the status they had (a live product with no photo comes back as a draft). More than 10 answer with a preview for confirm_action.",
    input: agentProductIdsSchema,
    output: orPreview({ restored: z.array(z.string()), notFound: z.array(z.string()), storeWentLive: writeFields.storeWentLive }),
    scope: "products.write",
    write: true,
    annotations: { ...ADD, idempotentHint: true },
    bulk: {
      items: (args) => new Set(args.productIds).size,
      preview: (args, actor) => previewProducts(actor, args, (n) => `Bring ${n} products back from Trash. Those that were live show on the store again.`),
    },
    run: async (args, actor) => {
      const out = await agentRestoreProducts(contextFor(actor, args.storeId), args.productIds);
      // Once for the store, whatever the number of products restored.
      const site = out.wentLive ? await storeGoesLive(actor, args.storeId, out.invalidation) : null;
      return {
        data: { restored: out.restored, notFound: args.productIds.filter((id) => !out.restored.includes(id)), ...(site?.storeWentLive && { storeWentLive: true }) },
        storeId: args.storeId,
        resultRef: { restored: out.restored },
        invalidation: site?.invalidation ?? out.invalidation,
      };
    },
  }),
];
