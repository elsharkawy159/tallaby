import { z } from "zod";
import { mergeInvalidations, type CacheInvalidation } from "@workspace/cache/invalidate";
import { logServerError } from "@workspace/db/log";
import { agentCreateProductSchema, agentUpdateProductSchema } from "@workspace/lib/products/agent";
import {
  agentCreateProduct,
  agentGetProduct,
  agentListProducts,
  type AgentProductContext,
  agentRestoreProducts,
  agentSetProductStatus,
  agentTrashProducts,
  agentUpdateProduct,
} from "@workspace/lib/products/agent/server";
import { currencySchema, cursorSchema, dateTimeSchema, limitSchema, listOf, moneyInputSchema, moneySchema } from "@workspace/lib/store-api/common";
import { loadApiStore } from "@workspace/lib/store-api/context/server";
import { decodeCursor, encodeCursor, pageOf } from "@workspace/lib/store-api/cursor";
import { toApiProduct, toApiProductRow } from "@workspace/lib/webhooks/server";
import { importProductImages } from "../../mcp/images";
import { RestError } from "../errors";
import { dataOf, defineRoute, type RestContext } from "../route";

/** Products (ROADMAP.md F-17a): the services behind the assistants' product tools, with money as strings in the store's currency. */

const TAG = "Products";
const ID = "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10";

const productContext = (ctx: RestContext): AgentProductContext => ({
  sellerId: ctx.sellerId,
  userId: ctx.userId,
  sellerStatus: ctx.sellerStatus,
  storeId: ctx.storeId,
});

// ── Input ───────────────────────────────────────────────────────────────────

/** "149.50" → 149.5, what the product services take; they round to the store's rule on save. */
const priceInput = moneyInputSchema
  .refine((value) => Number(value) > 0 && Number(value) <= 10_000_000, "must be more than 0 and at most 10000000")
  .transform(Number)
  .describe('What the customer pays, as a decimal string such as "149.50", in the store\'s currency.');
const compareAtInput = priceInput.describe('The higher "before" price, shown struck through, as a decimal string.');

const variantInput = agentCreateProductSchema.shape.variants
  .unwrap()
  .element.extend({ price: priceInput, compareAtPrice: compareAtInput.optional() });
const variantsInput = z
  .array(variantInput)
  .max(100)
  .describe("Every variant lists the same options in the same order, with its own price and stock.");

const createBody = agentCreateProductSchema.omit({ storeId: true, idempotencyKey: true }).extend({
  price: priceInput,
  compareAtPrice: compareAtInput.nullable().optional(),
  variants: variantsInput.optional(),
  categoryId: agentCreateProductSchema.shape.categoryId.describe(
    "A Tallaby category (GET /v1/platform-categories). Needed, unless the store category was made from one.",
  ),
  storeCategoryId: agentCreateProductSchema.shape.storeCategoryId.describe("One of the store's own categories (GET /v1/categories)."),
  images: agentCreateProductSchema.shape.images.describe("1 to 10 public https links to JPEG, PNG or WebP photos of up to 5 MB. Tallaby copies them."),
  trackStock: agentCreateProductSchema.shape.trackStock.describe("false: unlimited stock; orders never count it."),
  publish: agentCreateProductSchema.shape.publish.describe("false keeps it as a hidden draft. Default true: it is live at once."),
});

const updateBody = agentUpdateProductSchema.omit({ storeId: true, productId: true }).extend({
  price: priceInput.optional(),
  compareAtPrice: compareAtInput.nullable().optional(),
  variants: variantsInput
    .describe("Replaces the whole list. Send the `id` of each variant to keep; one left out is deleted; [] removes them all.")
    .optional(),
  images: agentUpdateProductSchema.shape.images.describe("Replaces the photos. Keep one by sending its address from GET; add one with a public https link."),
  status: z.enum(["active", "draft"]).optional().describe("active: shown on the store (needs a photo). draft: hidden."),
});

const listQuery = z.strictObject({
  search: z.string().trim().min(1).max(100).optional().describe("Words in the Arabic or English name, or part of a SKU."),
  status: z.enum(["active", "draft", "trash"]).optional().describe("Left out: every product that isn't in Trash."),
  storeCategoryId: z.guid().optional().describe("One of the store's categories; a category includes every category inside it."),
  maxStock: z.coerce.number().int().min(0).max(1_000_000).optional().describe("Only products whose `quantity` in this list (the sum of the variants, when there are any) is this much or less. Unlimited stock, pre-orders and bundles are left out."),
  updatedSince: z.iso
    .datetime({ offset: true })
    .optional()
    .describe(
      "Only products changed at or after this time (ISO 8601 with a time zone), a variant's stock or price included, oldest change first, to keep a copy in sync. Without `status`, products in Trash come too, with `inTrash: true`. Start the next sync a minute before the last one.",
    ),
  limit: limitSchema,
  cursor: cursorSchema,
});

// ── Output ──────────────────────────────────────────────────────────────────

const both = (what: string) => z.object({ ar: z.string().nullable(), en: z.string().nullable() }).describe(what);
const statusSchema = z.enum(["draft", "pending", "active", "rejected"]).describe("active: on the store. draft: hidden. pending and rejected: set by Tallaby.");

const productRowSchema = z.object({
  id: z.string(),
  title: both("The name in Arabic and English."),
  status: statusSchema,
  inTrash: z.boolean(),
  currency: currencySchema,
  price: moneySchema,
  compareAtPrice: moneySchema.nullable(),
  quantity: z.number().describe("Units in stock; the sum of the variants when there are any. Means nothing when `trackStock` is false."),
  trackStock: z.boolean().describe("false: unlimited stock."),
  variants: z.number().int().describe("How many variants it has."),
  sku: z.string().nullable(),
  image: z.string().nullable().describe("The first photo."),
  storeCategoryId: z.string().nullable(),
  updatedAt: dateTimeSchema.nullable().describe("When the product or one of its variants last changed."),
});

const copySchema = z
  .object({
    title: z.string().nullable(),
    description: z.string().nullable().describe("Short description, HTML."),
    content: z.string().nullable().describe("Long description, HTML."),
    bulletPoints: z.array(z.unknown()),
    metaTitle: z.string().nullable(),
    metaDescription: z.string().nullable(),
    keywords: z.array(z.string()),
  })
  .nullable();

export const productSchema = z.object({
  id: z.string(),
  status: statusSchema,
  inTrash: z.boolean(),
  sku: z.string().nullable(),
  slug: z.string().nullable(),
  url: z.string().nullable().describe("The product's page on the store."),
  currency: currencySchema,
  price: moneySchema,
  compareAtPrice: moneySchema.nullable().describe('The "before" price, or null.'),
  discountEndsAt: dateTimeSchema.nullable(),
  quantity: z.number().describe("The product's own stock. With variants, each variant has its own."),
  trackStock: z.boolean().describe("false: unlimited stock."),
  isBundle: z.boolean(),
  bundleItems: z
    .array(
      z.object({
        productId: z.string(),
        variantId: z.string().nullable(),
        sku: z.string().nullable(),
        name: z.string(),
        variantName: z.string().nullable(),
        quantity: z.number().int(),
      }),
    )
    .nullable()
    .describe("What one bundle contains; null when it isn't a bundle. Edited in the dashboard only."),
  bundleAvailable: z.number().nullable().describe("Bundles that can be sold now; null = unlimited, or not a bundle."),
  images: z.array(z.string()),
  category: z.object({ id: z.string(), name: z.string().nullable(), nameAr: z.string().nullable() }).nullable().describe("Tallaby's category."),
  storeCategory: z
    .object({ id: z.string(), name: z.string().nullable(), nameAr: z.string().nullable(), parentId: z.string().nullable() })
    .nullable()
    .describe("The store's own category."),
  condition: z.string().nullable(),
  freeDelivery: z.boolean(),
  maxOrderQuantity: z.number().int().nullable(),
  weightGrams: z.number().nullable(),
  copy: z.object({ ar: copySchema, en: copySchema }),
  variants: z.array(
    z.object({
      id: z.string(),
      title: both("The variant's name."),
      options: z.object({ ar: z.array(z.unknown()), en: z.array(z.unknown()) }).describe("Option values in order, such as Red, M."),
      price: moneySchema,
      compareAtPrice: moneySchema.nullable(),
      stock: z.number().int(),
      sku: z.string().nullable(),
      isDefault: z.boolean(),
      image: z.string().nullable(),
    }),
  ),
  createdAt: dateTimeSchema.nullable(),
  updatedAt: dateTimeSchema.nullable().describe("When the product or one of its variants last changed."),
});

// ── Helpers ─────────────────────────────────────────────────────────────────

async function readProduct(ctx: RestContext, productId: string) {
  const [product, store] = await Promise.all([agentGetProduct(productContext(ctx), productId), loadApiStore(ctx)]);
  return { data: toApiProduct(product, store.currency) };
}

/**
 * A product went live: a store that was never published, with a chosen template,
 * goes live with it (owner, 2026-11-17), as in the dashboard and the assistants'
 * tools. Never throws: the product write is done. Loaded on first use, because
 * the publish code is large.
 */
async function storeGoesLive(ctx: RestContext, invalidation: CacheInvalidation): Promise<CacheInvalidation> {
  try {
    const { publishNewStoreIfReady } = await import("@workspace/lib/store-sites/auto-publish");
    const result = await publishNewStoreIfReady(ctx.sellerId, ctx.storeId, ctx.userId);
    return result.published ? mergeInvalidations(invalidation, result.invalidation) : invalidation;
  } catch (error) {
    logServerError("publish", "api auto-publish failed", { storeId: ctx.storeId }, error);
    return invalidation;
  }
}

const replayProduct = (ctx: RestContext, ref: Record<string, unknown>) => readProduct(ctx, String(ref.productId));

const exampleRow = {
  id: ID,
  title: { ar: "قميص قطن", en: "Cotton shirt" },
  status: "active",
  inTrash: false,
  currency: "EGP",
  price: "349.00",
  compareAtPrice: "450.00",
  quantity: 24,
  trackStock: true,
  variants: 0,
  sku: "SHIRT-01",
  image: "https://example.supabase.co/storage/v1/object/public/products/shirt.webp",
  storeCategoryId: null,
  updatedAt: "2026-12-03T09:30:00.000Z",
};
const exampleCopy = (title: string) => ({ title, description: null, content: null, bulletPoints: [], metaTitle: title, metaDescription: null, keywords: [] });
const exampleProduct = {
  id: ID,
  status: "active",
  inTrash: false,
  sku: "SHIRT-01",
  slug: "cotton-shirt",
  url: "https://example.mytallaby.com/products/cotton-shirt",
  currency: "EGP",
  price: "349.00",
  compareAtPrice: "450.00",
  discountEndsAt: null,
  quantity: 24,
  trackStock: true,
  isBundle: false,
  bundleItems: null,
  bundleAvailable: null,
  images: ["https://example.supabase.co/storage/v1/object/public/products/shirt.webp"],
  category: { id: "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11", name: "Shirts", nameAr: "قمصان" },
  storeCategory: null,
  condition: "new",
  freeDelivery: false,
  maxOrderQuantity: null,
  weightGrams: 250,
  copy: { ar: exampleCopy("قميص قطن"), en: exampleCopy("Cotton shirt") },
  variants: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-03T09:30:00.000Z",
};

// ── Routes ──────────────────────────────────────────────────────────────────

export const productRoutes = [
  defineRoute({
    method: "GET",
    path: "/products",
    operationId: "listProducts",
    tag: TAG,
    summary: "List products",
    description: "The store's products, newest first. To keep a copy in sync, send `updatedSince`: then they come in the order they changed.",
    scope: "store.read",
    query: listQuery,
    response: listOf(productRowSchema),
    examples: { response: { data: [exampleRow], nextCursor: null } },
    run: async (ctx, { query }) => {
      const list = query.updatedSince === undefined ? "products.created" : "products.changed";
      const after = decodeCursor(list, ["timestamp", "uuid"], query.cursor);
      const [found, store] = await Promise.all([
        agentListProducts(productContext(ctx), {
          query: query.search,
          status: query.status,
          storeCategoryId: query.storeCategoryId,
          maxStock: query.maxStock,
          updatedSince: query.updatedSince,
          after: after ? { key: after[0]!, id: after[1]! } : null,
          limit: query.limit + 1,
        }),
        loadApiStore(ctx),
      ]);
      const { page, nextCursor } = pageOf(found, query.limit, ({ row, key }) => encodeCursor(list, [key, row.id]));
      return { body: { data: page.map(({ row }) => toApiProductRow(row, store.currency)), nextCursor } };
    },
  }),
  defineRoute({
    method: "POST",
    path: "/products",
    operationId: "createProduct",
    tag: TAG,
    summary: "Add a product",
    description:
      "Names and texts are needed in Arabic and English. With a photo the product is live at once, unless `publish` is false. The store's price rounding rule can change the price: the answer has the saved one.",
    scope: "products.write",
    body: createBody,
    response: dataOf(productSchema),
    status: 201,
    examples: {
      request: {
        title: { ar: "قميص قطن", en: "Cotton shirt" },
        price: "349.00",
        compareAtPrice: "450.00",
        quantity: 24,
        sku: "SHIRT-01",
        categoryId: "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11",
        images: ["https://example.com/shirt.jpg"],
        weightGrams: 250,
      },
      response: { data: exampleProduct },
    },
    run: async (ctx, { body }) => {
      const created = await importProductImages(ctx.sellerId, (upload) => agentCreateProduct(productContext(ctx), { ...body, storeId: ctx.storeId }, upload, "api"));
      return {
        ref: { productId: created.productId },
        invalidation: created.wentLive ? await storeGoesLive(ctx, created.invalidation) : created.invalidation,
      };
    },
    replay: replayProduct,
  }),
  defineRoute({
    method: "GET",
    path: "/products/{id}",
    operationId: "getProduct",
    tag: TAG,
    summary: "Get a product",
    description: "Everything about one product, its variants included. A product in Trash is returned with `inTrash: true`.",
    scope: "store.read",
    response: dataOf(productSchema),
    examples: { response: { data: exampleProduct } },
    run: async (ctx, { id }) => ({ body: await readProduct(ctx, id) }),
  }),
  defineRoute({
    method: "PATCH",
    path: "/products/{id}",
    operationId: "updateProduct",
    tag: TAG,
    summary: "Change a product",
    description: "Send only the fields to change. `status` shows or hides the product. All of it is saved, or nothing: if the product can't be shown, the other fields don't change either.",
    scope: "products.write",
    body: updateBody,
    response: dataOf(productSchema),
    examples: { request: { price: "299.00", compareAtPrice: null, status: "active" }, response: { data: { ...exampleProduct, price: "299.00", compareAtPrice: null } } },
    run: async (ctx, { id, body }) => {
      const { status, ...fields } = body;
      const changed = Object.values(fields).some((value) => value !== undefined);
      if (!changed && !status) throw new RestError(422, "validation_failed", "Send at least one field to change.");

      if (!changed && status) {
        const moved = await agentSetProductStatus(productContext(ctx), id, status);
        const wentLive = status === "active" && moved.changed;
        return { ref: { productId: id }, invalidation: wentLive ? await storeGoesLive(ctx, moved.invalidation) : moved.invalidation };
      }
      const updated = await importProductImages(ctx.sellerId, (upload) =>
        agentUpdateProduct(productContext(ctx), { ...fields, storeId: ctx.storeId, productId: id }, upload, { status }),
      );
      return { ref: { productId: id }, invalidation: updated.wentLive ? await storeGoesLive(ctx, updated.invalidation) : updated.invalidation };
    },
    replay: replayProduct,
  }),
  defineRoute({
    method: "DELETE",
    path: "/products/{id}",
    operationId: "deleteProduct",
    tag: TAG,
    summary: "Move a product to Trash",
    description: "It leaves the store and shoppers' carts at once. It can be restored for 30 days, then it is deleted for good.",
    scope: "products.write",
    response: dataOf(z.object({ id: z.string(), inTrash: z.literal(true) })),
    examples: { response: { data: { id: ID, inTrash: true } } },
    run: async (ctx, { id }) => {
      const out = await agentTrashProducts(productContext(ctx), [id]);
      if (!out.trashed.length) {
        // Already there is fine; another store's product or none is not.
        const product = await agentGetProduct(productContext(ctx), id);
        if (!product.inTrash) throw new RestError(409, "conflict", "The product couldn't be moved to Trash. Try again.");
      }
      return { body: { data: { id, inTrash: true } }, invalidation: out.invalidation };
    },
  }),
  defineRoute({
    method: "POST",
    path: "/products/{id}/restore",
    operationId: "restoreProduct",
    tag: TAG,
    summary: "Restore a product from Trash",
    description: "It comes back with the status it had; a live product without a photo comes back as a draft.",
    scope: "products.write",
    response: dataOf(productSchema),
    examples: { response: { data: exampleProduct } },
    run: async (ctx, { id }) => {
      const out = await agentRestoreProducts(productContext(ctx), [id]);
      // Not in Trash is fine; another store's product or none is not found.
      if (!out.restored.length) await agentGetProduct(productContext(ctx), id);
      return { ref: { productId: id }, invalidation: out.wentLive ? await storeGoesLive(ctx, out.invalidation) : out.invalidation };
    },
    replay: replayProduct,
  }),
];
