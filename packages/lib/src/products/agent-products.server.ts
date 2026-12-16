/**
 * Product commands for MCP assistants (ROADMAP.md F-29f, design note §6–§7).
 * Server only, no `next/*` imports: apps/backend calls these and broadcasts
 * the returned cache invalidation itself.
 *
 * Tenancy (CLAUDE.md rule 5; F-87c slice 6): every function takes the seller
 * and store from the verified token or the checked builder store (never from
 * tool input alone: the MCP wrapper also refuses a store outside the grant),
 * re-checks in SQL that the store is the seller's, and only touches a product
 * that passes the shared `productInStore(store, { catalogSplit, scope: 'shown' })`
 * condition, in the read and again in the write's WHERE. Before the catalog
 * split (`stores_catalog_split` off) that is today's rule: the seller's
 * product that the store shows (catalog_mode 'all', or its picks), and a store
 * in "selected" mode gets a new product added to its picks. After the split it
 * is `products.store_id = store`. A new product always gets `store_id` = the
 * store, so it belongs to that store once the split runs.
 *
 * Side effects match the dashboard's createProduct/updateProduct: the status
 * rule, price normalization, sanitized rich text, both translations, variants
 * reconciled in place (ids kept), stock history context, category counts and
 * cache invalidation.
 */
import { randomUUID } from "node:crypto";
import {
  invalidateProduct,
  invalidateSellerProducts,
  invalidateStoreCatalog,
  mergeInvalidations,
  type CacheInvalidation,
  type ProductCacheSnapshot,
} from "@workspace/cache/invalidate";
import {
  and,
  asc,
  categories,
  count,
  db,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  productTranslations,
  productVariants,
  products,
  sellerProductCategories,
  sql,
  storeProducts,
  stores,
} from "@workspace/db";
import { syncCategoryProductCountForProductChange, syncCategoryProductCountForProductMutation } from "@workspace/db/categories";
import { setStockContext } from "@workspace/db/inventory";
import type { ProductAddedVia } from "./added-via.lib";
import { bundleAvailability } from "./bundles.lib";
import { loadBundleItems } from "./bundles.server";
import { syncProductVariants } from "@workspace/db/products";
import {
  aliasedProductShownInStore,
  aliasedTaxonomyInStore,
  productInStore,
  taxonomyInStore,
  taxonomyStoreIdForWrite,
  type TaxonomyScope,
} from "../stores/store-scope.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { storeUrl } from "../storefront";
import { categoryPaths, flattenCategoryTree } from "../store-sites/category-tree.lib";
import { categoryBranchIds } from "../store-sites/category-tree.server";
import { isRichTextEmpty, sanitizeRichTextHtml } from "@workspace/tiptap/sanitize";
import type { AgentCreateProductInput, AgentSearchProductsInput, AgentUpdateProductInput } from "./agent-products.dto";
import {
  buildAgentPrice,
  buildVariantRows,
  checkAgentVariants,
  cleanAgentKeywords,
  clipText,
  existingImagePath,
  htmlToText,
  imageList,
  lastProductChange,
  nextAgentProductStatus,
  productImagePrefix,
  productImageUrl,
  readAgentPrice,
  slugifyTitle,
  textToHtml,
  variantStockTotal,
  type ProductStatusValue,
} from "./agent-products.lib";
import { restoreProducts, trashProducts } from "./trash.server";
import { roundPricePayload, roundVariantPriceRow } from "./price-rounding-payload.lib";
import { loadStorePriceRounding } from "./price-rounding.server";
import { DIGITAL_FILE_REQUIRED, digitalProductsWithoutFiles } from "./digital-publish.server";
import { CATEGORY_KIND_MISMATCH, categoryMatchesProductType, toProductKind, type ProductKind } from "./category-kind.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AgentProductErrorCode =
  | "not_found"
  | "store_read_only"
  | "invalid_category"
  | "category_required"
  | "invalid_store_category"
  | "store_category_limit"
  | "image_failed"
  | "image_required"
  | "sku_taken"
  | "variants_invalid"
  | "cannot_publish";

export class AgentProductError extends Error {
  constructor(
    readonly code: AgentProductErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AgentProductError";
  }
}

/** Who is acting (from the verified MCP token) and in which store. */
export type AgentProductContext = {
  sellerId: string;
  /** The user who approved the assistant (stock history actor). */
  userId: string;
  /** sellers.status: only "approved" sellers can make products live. */
  sellerStatus: string;
  storeId: string;
};

/** Stores an image the tool downloaded; returns the path in the "products" bucket, or null on failure. */
export type ProductImageUploader = (url: string) => Promise<{ ok: true; path: string } | { ok: false; reason: string }>;

const SELLER_CATEGORIES_MAX_ITEMS = 1000;

const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? null;

// ── Store and product access ────────────────────────────────────────────────

type AgentStore = {
  id: string;
  status: string;
  catalogMode: string;
  subdomain: string;
  /** `stores_catalog_split`, read once per call (never cached, never from the client). */
  catalogSplit: boolean;
};

async function loadStore(ctx: AgentProductContext, forWrite: boolean): Promise<AgentStore> {
  const [row] = await db
    .select({ id: stores.id, status: stores.status, catalogMode: stores.catalogMode, subdomain: stores.subdomain })
    .from(stores)
    .where(and(eq(stores.id, ctx.storeId), eq(stores.sellerId, ctx.sellerId), isNull(stores.deletedAt)))
    .limit(1);
  if (!row) throw new AgentProductError("not_found", "Store not found.");
  const store: AgentStore = { ...row, catalogSplit: await isSwitchOn("stores_catalog_split") };
  if (forWrite && store.status !== "active") throw new AgentProductError("store_read_only", "This store is archived or suspended; products can't be changed from it.");
  return store;
}

/**
 * The seller's product that this store shows (any status, Trash included, not
 * purged). Scope `shown`, as the agent has always worked: before the split a
 * store in "selected" mode only reaches its picks; after it, both scopes are
 * `products.store_id = store`.
 */
function storeShowsProduct(store: AgentStore, sellerId: string) {
  return and(
    eq(products.sellerId, sellerId),
    isNull(products.purgedAt),
    productInStore(store.id, { catalogSplit: store.catalogSplit, scope: "shown" }),
  );
}

async function loadSnapshot(q: Tx | typeof db, sellerId: string, productId: string) {
  const row = await q.query.products.findFirst({
    where: and(eq(products.id, productId), eq(products.sellerId, sellerId)),
    with: { productTranslations: { columns: { locale: true, slug: true } } },
  });
  return row ?? null;
}

function snapshotOf(row: NonNullable<Awaited<ReturnType<typeof loadSnapshot>>>): ProductCacheSnapshot {
  return {
    id: row.id,
    sellerId: row.sellerId,
    storeId: row.storeId,
    categoryId: row.categoryId,
    brandId: row.brandId,
    slugs: row.productTranslations.map((t) => ({ locale: t.locale, slug: t.slug })),
    status: row.status,
    isFeatured: row.isFeatured ?? false,
    isTrending: row.isTrending ?? false,
    isSeasonal: row.isSeasonal ?? false,
    isMostSelling: row.isMostSelling ?? false,
    isPlatformChoice: row.isPlatformChoice ?? false,
    sponsored: row.sponsored ?? false,
    priceKey: JSON.stringify(row.price ?? null),
  };
}

async function requireProduct(store: AgentStore, sellerId: string, productId: string, { allowTrash = false } = {}) {
  const [row] = await db
    .select({ id: products.id, status: products.status, images: products.images, deletedAt: products.deletedAt, sku: products.sku, isBundle: products.isBundle, productType: products.productType })
    .from(products)
    .where(and(eq(products.id, productId), storeShowsProduct(store, sellerId), allowTrash ? undefined : isNull(products.deletedAt)))
    .limit(1);
  if (!row) throw new AgentProductError("not_found", "Product not found in this store.");
  return row;
}

// ── Taxonomy ────────────────────────────────────────────────────────────────

/** The store's own categories (F-87d): the seller's list before the split, `store_id` = the store after it. */
const taxonomyOf = (ctx: AgentProductContext, store: AgentStore): TaxonomyScope => ({
  sellerId: ctx.sellerId,
  storeId: store.id,
  catalogSplit: store.catalogSplit,
});

/**
 * Checks the categories a write names. Writes nothing: a store category that is
 * only named and doesn't exist yet comes back as `addStoreCategory`, which the
 * caller runs last, when nothing can refuse the write any more.
 */
async function resolveCategories(
  ctx: AgentProductContext,
  store: AgentStore,
  input: {
    categoryId?: string;
    storeCategoryId?: string | null;
    storeCategoryName?: { ar?: string; en: string };
  },
  /** The product's type: its Tallaby category must be of that kind (F-108e). */
  productKind: ProductKind = "physical",
): Promise<{ categoryId?: string; sellerCategoryId?: string | null; addStoreCategory?: () => Promise<string>; taxonomyChanged: boolean }> {
  let sellerCategoryId: string | null | undefined = input.storeCategoryId;
  let sourceCategoryId: string | null = null;
  let addStoreCategory: (() => Promise<string>) | undefined;

  if (input.storeCategoryName) {
    const scope = taxonomyOf(ctx, store);
    const name = input.storeCategoryName;
    const found = await findStoreCategory(scope, name);
    if (found) {
      sellerCategoryId = found.id;
      sourceCategoryId = found.sourceCategoryId;
    } else {
      addStoreCategory = () => addStoreCategoryByName(scope, name);
    }
  } else if (sellerCategoryId) {
    const [own] = await db
      .select({ id: sellerProductCategories.id, sourceCategoryId: sellerProductCategories.sourceCategoryId })
      .from(sellerProductCategories)
      .where(and(eq(sellerProductCategories.id, sellerCategoryId), taxonomyInStore(sellerProductCategories, taxonomyOf(ctx, store))))
      .limit(1);
    if (!own) throw new AgentProductError("invalid_store_category", "Store category not found. Use list_store_categories.");
    sourceCategoryId = own.sourceCategoryId;
  }

  let categoryId = input.categoryId;
  if (categoryId) {
    const [cat] = await db.select({ id: categories.id, kind: categories.productKind }).from(categories).where(eq(categories.id, categoryId)).limit(1);
    if (!cat) throw new AgentProductError("invalid_category", "Unknown Tallaby category. Use search_categories.");
    // F-108e: the existing code, so every caller that handles invalid_category keeps working.
    if (!categoryMatchesProductType(cat.kind, productKind)) {
      throw new AgentProductError(
        "invalid_category",
        `That category is for ${toProductKind(cat.kind)} products and this product is ${productKind}. Use search_categories with productKind "${productKind}".`,
        { reason: CATEGORY_KIND_MISMATCH },
      );
    }
  } else if (sourceCategoryId) {
    // A store category copied from a Tallaby category of the other kind (F-108e) leaves the Tallaby category as it is.
    const [source] = await db.select({ kind: categories.productKind }).from(categories).where(eq(categories.id, sourceCategoryId)).limit(1);
    if (source && categoryMatchesProductType(source.kind, productKind)) categoryId = sourceCategoryId;
  }
  return { categoryId, sellerCategoryId, addStoreCategory, taxonomyChanged: sellerCategoryId !== undefined || addStoreCategory !== undefined };
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

async function findStoreCategory(scope: TaxonomyScope, name: { ar?: string; en: string }) {
  const keys = [name.en, name.ar].filter((n): n is string => Boolean(n?.trim())).map(nameKey);
  const [row] = await db
    .select({ id: sellerProductCategories.id, sourceCategoryId: sellerProductCategories.sourceCategoryId })
    .from(sellerProductCategories)
    .where(
      and(
        taxonomyInStore(sellerProductCategories, scope),
        or(
          ...keys.flatMap((key) => [
            sql`lower(btrim(${sellerProductCategories.name})) = ${key}`,
            sql`lower(btrim(${sellerProductCategories.nameAr})) = ${key}`,
          ]),
        ),
      ),
    )
    // A main category first, then by position (0171, same as the dashboard's ensureTaxonomyItem).
    .orderBy(sql`(${sellerProductCategories.parentId} IS NULL) DESC`, asc(sellerProductCategories.position))
    .limit(1);
  return row;
}

async function addStoreCategoryByName(scope: TaxonomyScope, name: { ar?: string; en: string }): Promise<string> {
  const { sellerId } = scope;
  const [counted] = await db.select({ total: count() }).from(sellerProductCategories).where(taxonomyInStore(sellerProductCategories, scope));
  if ((counted?.total ?? 0) >= SELLER_CATEGORIES_MAX_ITEMS) throw new AgentProductError("store_category_limit", "The store already has the maximum number of categories.");
  try {
    const [row] = await db
      .insert(sellerProductCategories)
      .values({
        sellerId,
        // The store the agent works in; read only after the split (0163 must not assume NULL).
        storeId: taxonomyStoreIdForWrite(scope),
        name: name.en.trim().replace(/\s+/g, " "),
        nameAr: name.ar?.trim().replace(/\s+/g, " ") || null,
        position: sql<number>`(SELECT coalesce(max(t.position), -1) + 1 FROM ${sellerProductCategories} t WHERE ${aliasedTaxonomyInStore("t", scope)})`,
      })
      .returning({ id: sellerProductCategories.id });
    return row!.id;
  } catch (error) {
    // Added at the same moment by another call (the main-category name key, 0171): use that one.
    const raced = await findStoreCategory(scope, name);
    if (raced) return raced.id;
    throw error;
  }
}

// ── Images ──────────────────────────────────────────────────────────────────

/**
 * Turns image refs into stored paths: images the product already has are kept,
 * https URLs are downloaded (three at a time). Any failure fails the call with
 * the URLs that did not work, so the assistant can retry with other ones.
 */
async function resolveImages(refs: readonly string[], current: readonly string[], upload: ProductImageUploader): Promise<Map<string, string>> {
  const prefix = productImagePrefix(supabaseUrl());
  const resolved = new Map<string, string>();
  const todo: string[] = [];
  for (const ref of new Set(refs)) {
    const kept = existingImagePath(ref, current, prefix);
    if (kept) resolved.set(ref, kept);
    else todo.push(ref);
  }
  const failed: { url: string; reason: string }[] = [];
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.all(
      todo.slice(i, i + 3).map(async (ref) => {
        if (!/^https:\/\//i.test(ref)) {
          failed.push({ url: ref.slice(0, 200), reason: "not an https URL or an image of this product" });
          return;
        }
        const result = await upload(ref);
        if (result.ok) resolved.set(ref, result.path);
        else failed.push({ url: ref.slice(0, 200), reason: result.reason });
      }),
    );
  }
  if (failed.length) {
    throw new AgentProductError("image_failed", "Some images could not be used. Give public https links to JPEG, PNG or WebP files up to 5 MB.", { failed });
  }
  return resolved;
}

/** The stored paths for `refs`, in order, without repeats. */
const pathsFor = (refs: readonly string[], resolved: Map<string, string>) => [...new Set(refs.map((ref) => resolved.get(ref)!))];

// ── Copy ────────────────────────────────────────────────────────────────────

function richText(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const clean = sanitizeRichTextHtml(textToHtml(value));
  return isRichTextEmpty(clean) ? null : clean;
}

type Copy = {
  title: { ar: string; en: string };
  description?: { ar: string; en: string } | null;
  content?: { ar: string; en: string } | null;
  bulletPoints?: { ar: string[]; en: string[] };
  seo?: AgentCreateProductInput["seo"];
};

function translationValues(copy: Copy, locale: "ar" | "en", slug: string, previous?: { metaTitle: string | null; metaDescription: string | null; metaKeywords: string[] }) {
  const title = copy.title[locale].trim();
  const description = copy.description === undefined ? undefined : richText(copy.description?.[locale]);
  const content = copy.content === undefined ? undefined : richText(copy.content?.[locale]);
  const seo = copy.seo?.[locale];
  const metaTitle = seo?.metaTitle?.trim() || (previous ? previous.metaTitle : null) || clipText(title, 60);
  const autoDescription = clipText(htmlToText(description ?? content ?? ""), 160) || null;
  const metaDescription = seo?.metaDescription?.trim() || (previous ? previous.metaDescription : null) || autoDescription;
  return {
    title,
    slug,
    ...(description !== undefined ? { description } : {}),
    ...(content !== undefined ? { content } : {}),
    ...(copy.bulletPoints ? { bulletPoints: copy.bulletPoints[locale].map((p) => p.trim()).filter(Boolean) } : {}),
    metaTitle,
    metaDescription,
    metaKeywords: seo?.keywords ? cleanAgentKeywords(seo.keywords) : (previous?.metaKeywords ?? []),
  };
}

async function uniqueSlug(q: Tx, title: string, productId: string | null): Promise<string> {
  const base = slugifyTitle(title, randomUUID().slice(0, 8));
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${randomUUID().slice(0, 4 + attempt)}`;
    const [taken] = await q
      .select({ id: productTranslations.id })
      .from(productTranslations)
      .where(
        and(
          eq(productTranslations.slug, candidate),
          productId ? ne(productTranslations.productId, productId) : undefined,
        ),
      )
      .limit(1);
    if (!taken) return candidate;
  }
  return `${base}-${randomUUID().slice(0, 12)}`;
}

async function skuTaken(sellerId: string, sku: string, productId: string | null): Promise<boolean> {
  const [row] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.sellerId, sellerId), eq(products.sku, sku), productId ? ne(products.id, productId) : undefined))
    .limit(1);
  return Boolean(row);
}

function generatedSku(): string {
  return `SKU-${Date.now().toString().slice(-6)}-${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function variantImagesFor(variants: readonly { image?: string }[], resolved: Map<string, string>): (string | null)[] {
  return variants.map((v) => (v.image ? (resolved.get(v.image) ?? null) : null));
}

// ── Commands ────────────────────────────────────────────────────────────────

export type AgentProductWriteResult = {
  productId: string;
  status: ProductStatusValue;
  slug: string;
  /** This write made the product live (it was new or not live before). */
  wentLive: boolean;
  invalidation: CacheInvalidation;
  /**
   * The product price as stored, when this write set it: the store's price
   * rounding rule (F-112b) may have changed what was sent.
   */
  savedPrice?: { price: number; compareAtPrice: number | null };
};

export async function agentCreateProduct(
  ctx: AgentProductContext,
  input: AgentCreateProductInput,
  upload: ProductImageUploader,
  /** Shown to Admin (0199). AI callers (MCP, in-app agent, AI builder) keep the default. */
  addedVia: ProductAddedVia = "ai",
): Promise<AgentProductWriteResult> {
  const store = await loadStore(ctx, true);
  const variants = input.variants ?? [];
  const variantProblem = checkAgentVariants(variants);
  if (variantProblem) throw new AgentProductError("variants_invalid", `Variants are not valid: ${variantProblem}.`);

  const taxonomy = await resolveCategories(ctx, store, input);
  if (!taxonomy.categoryId) {
    throw new AgentProductError("category_required", "Pick a Tallaby category (search_categories) for the product.");
  }

  const sku = input.sku?.trim() || generatedSku();
  if (await skuTaken(ctx.sellerId, sku, null)) throw new AgentProductError("sku_taken", `SKU "${sku}" is already used by another product.`);

  const variantRefs = variants.map((v) => v.image).filter((v): v is string => Boolean(v));
  const resolved = await resolveImages([...input.images, ...variantRefs], [], upload);
  const images = pathsFor(input.images, resolved);

  const status = nextAgentProductStatus({
    previous: null,
    hasImage: images.length > 0,
    canPublish: ctx.sellerStatus === "approved",
    wantDraft: input.publish === false,
  });
  const discountEndsAt = input.discountEndsAt ?? null;
  const quantity = input.quantity ?? (variants.length ? variantStockTotal(variants) : 0);
  const pickNeeded = !store.catalogSplit && store.catalogMode === "selected";
  // The store's price rounding rule (F-112b): product and variant prices are saved rounded.
  const rounding = await loadStorePriceRounding(ctx.sellerId, store.id);
  const price = roundPricePayload(buildAgentPrice(input.price, input.compareAtPrice, discountEndsAt), rounding);
  const sellerCategoryId = taxonomy.addStoreCategory ? await taxonomy.addStoreCategory() : taxonomy.sellerCategoryId;

  const created = await db.transaction(async (tx) => {
    await setStockContext(tx, { reason: "edit", actorId: ctx.userId, storeId: store.id });
    const [row] = await tx
      .insert(products)
      .values({
        sellerId: ctx.sellerId,
        // The checked store, never a client value (F-87c): the product belongs to it after the split.
        storeId: store.id,
        categoryId: taxonomy.categoryId!,
        sellerCategoryId: sellerCategoryId ?? null,
        sku,
        quantity: String(quantity),
        ...(input.trackStock !== undefined && { trackStock: input.trackStock }),
        images,
        price,
        status,
        addedVia,
        condition: input.condition ?? "new",
        freeDelivery: input.freeDelivery ?? false,
        maxOrderQuantity: input.maxOrderQuantity ?? null,
        dimensions: input.weightGrams ? { weight: input.weightGrams, weightUnit: "g", unit: "cm" } : null,
      })
      .returning({ id: products.id });
    const productId = row!.id;

    const slug = await uniqueSlug(tx, input.title.en, productId);
    const copy: Copy = { title: input.title, description: input.description, content: input.content, bulletPoints: input.bulletPoints, seo: input.seo };
    for (const locale of ["en", "ar"] as const) {
      const values = translationValues(copy, locale, slug);
      await tx.insert(productTranslations).values({
        productId,
        locale,
        title: values.title,
        slug,
        description: values.description ?? null,
        content: values.content ?? null,
        bulletPoints: values.bulletPoints ?? [],
        metaTitle: values.metaTitle,
        metaDescription: values.metaDescription,
        metaKeywords: values.metaKeywords,
      });
    }

    if (variants.length) {
      const rows = buildVariantRows(variants, { productSku: sku, productImages: images, variantImages: variantImagesFor(variants, resolved), discountEndsAt });
      await tx.insert(productVariants).values(rows.map(({ id: _id, ...v }) => ({ ...roundVariantPriceRow(v, rounding), productId })));
    }

    // Before the split, a "selected" store shows only its picks; after it, store_id is enough (never store_products).
    if (pickNeeded) {
      await tx
        .insert(storeProducts)
        .values({
          storeId: store.id,
          productId,
          position: sql<number>`(SELECT coalesce(max(sp.position), -1) + 1 FROM ${storeProducts} sp WHERE sp.store_id = ${store.id})`,
        })
        .onConflictDoNothing();
    }
    return { productId, slug };
  });

  await syncCategoryProductCountForProductChange({ categoryId: taxonomy.categoryId, previousStatus: null, nextStatus: status });
  const after = await loadSnapshot(db, ctx.sellerId, created.productId);
  const invalidation = mergeInvalidations(
    invalidateProduct(null, after ? snapshotOf(after) : null),
    ...(taxonomy.taxonomyChanged ? [invalidateSellerProducts(ctx.sellerId)] : []),
    ...(pickNeeded ? [invalidateStoreCatalog(ctx.sellerId, store.id, store.subdomain)] : []),
  );
  const stored = readAgentPrice(price);
  return {
    productId: created.productId,
    status,
    slug: created.slug,
    wentLive: status === "active",
    invalidation,
    savedPrice: { price: stored.price, compareAtPrice: stored.compareAtPrice },
  };
}

/**
 * Why a product can't be shown or hidden, with the dashboard's rules. `hasImage`
 * is about the product as it will be once the write is done.
 */
async function assertStatusAllowed(
  ctx: AgentProductContext,
  product: { id: string; status: string },
  wanted: "active" | "draft",
  hasImage: boolean,
): Promise<void> {
  if (product.status === "rejected") throw new AgentProductError("cannot_publish", "Tallaby took this product down; it can't be published or hidden here.");
  if (wanted === "draft") return;
  if (!hasImage) throw new AgentProductError("image_required", "Add at least one photo before publishing.");
  if (ctx.sellerStatus !== "approved") throw new AgentProductError("cannot_publish", "This account can't publish products right now.");
  // A digital product is never live without a file (F-108b).
  if ((await digitalProductsWithoutFiles(ctx.sellerId, [product.id])).size > 0) {
    throw new AgentProductError("cannot_publish", "This digital product has no file yet. Add its file in the Tallaby dashboard before publishing.", { reason: DIGITAL_FILE_REQUIRED });
  }
}

/**
 * Changes a product, all or nothing: every refusal comes before the first
 * write, and the writes are one transaction. With `options.status` the product
 * is also shown or hidden in that transaction.
 */
export async function agentUpdateProduct(
  ctx: AgentProductContext,
  input: AgentUpdateProductInput,
  upload: ProductImageUploader,
  options: { status?: "active" | "draft" } = {},
): Promise<AgentProductWriteResult> {
  const store = await loadStore(ctx, true);
  const current = await requireProduct(store, ctx.sellerId, input.productId);
  const before = await loadSnapshot(db, ctx.sellerId, input.productId);
  if (!before) throw new AgentProductError("not_found", "Product not found in this store.");

  // A bundle (0188, F-07f) never has variants; `isBundle` itself is never written here.
  if (current.isBundle && input.variants?.length) {
    throw new AgentProductError("variants_invalid", "A bundle can't have variants. Its items are edited in the Tallaby dashboard.");
  }
  if (input.variants) {
    const problem = checkAgentVariants(input.variants);
    if (problem) throw new AgentProductError("variants_invalid", `Variants are not valid: ${problem}.`);
  }
  if (options.status) await assertStatusAllowed(ctx, current, options.status, (input.images ?? imageList(current.images)).length > 0);
  const taxonomy = await resolveCategories(ctx, store, input, toProductKind(current.productType)); // F-108e
  if (input.sku && (await skuTaken(ctx.sellerId, input.sku.trim(), input.productId))) {
    throw new AgentProductError("sku_taken", `SKU "${input.sku}" is already used by another product.`);
  }

  const currentImages = imageList(current.images);
  const currentVariantImages = await db
    .select({ images: productVariants.images, imageUrl: productVariants.imageUrl })
    .from(productVariants)
    .where(eq(productVariants.productId, input.productId));
  // Photos the product or its variants already have can be kept by path or public URL.
  const knownImages = [...currentImages, ...currentVariantImages.flatMap((v) => [...imageList(v.images), ...(v.imageUrl ? [v.imageUrl] : [])])];

  const variantRefs = (input.variants ?? []).map((v) => v.image).filter((v): v is string => Boolean(v));
  const refs = [...(input.images ?? []), ...variantRefs];
  const resolved = refs.length ? await resolveImages(refs, knownImages, upload) : new Map<string, string>();
  const images = input.images ? pathsFor(input.images, resolved) : currentImages;

  const status =
    options.status ??
    nextAgentProductStatus({
      previous: current.status as ProductStatusValue,
      hasImage: images.length > 0,
      canPublish: ctx.sellerStatus === "approved",
    });
  // Reading the photos can take minutes. An unchanged status isn't written, and a changed one only over
  // the status read above, so an edit never undoes a takedown by Tallaby or a hide made meanwhile.
  const statusChanges = status !== current.status;

  const [storedPrice] = await db.select({ price: products.price }).from(products).where(eq(products.id, input.productId)).limit(1);
  const priceNow = readAgentPrice(storedPrice?.price);
  const priceChanged = input.price !== undefined || input.compareAtPrice !== undefined || input.discountEndsAt !== undefined;
  const discountEndsAt = input.discountEndsAt !== undefined ? input.discountEndsAt : priceNow.discountEndsAt;
  // The store's price rounding rule (F-112b), only when this write sets a product or variant price.
  const rounding = priceChanged || input.variants ? await loadStorePriceRounding(ctx.sellerId, store.id) : null;
  const newPrice = priceChanged
    ? roundPricePayload(
        buildAgentPrice(
          input.price ?? priceNow.price,
          input.compareAtPrice !== undefined ? input.compareAtPrice : priceNow.compareAtPrice,
          discountEndsAt,
        ),
        rounding,
      )
    : null;
  const sellerCategoryId = taxonomy.addStoreCategory ? await taxonomy.addStoreCategory() : taxonomy.sellerCategoryId;

  const slug = await db.transaction(async (tx) => {
    await setStockContext(tx, { reason: "edit", actorId: ctx.userId, storeId: store.id });
    const patch: Partial<typeof products.$inferInsert> = { ...(statusChanges && { status }), updatedAt: new Date().toISOString() };
    if (input.images) patch.images = images;
    if (newPrice) patch.price = newPrice;
    if (input.trackStock !== undefined) patch.trackStock = input.trackStock;
    if (input.quantity !== undefined) patch.quantity = String(input.quantity);
    else if (input.variants?.length) patch.quantity = String(variantStockTotal(input.variants));
    if (input.sku) patch.sku = input.sku.trim();
    if (taxonomy.categoryId) patch.categoryId = taxonomy.categoryId;
    if (sellerCategoryId !== undefined) patch.sellerCategoryId = sellerCategoryId;
    if (input.condition) patch.condition = input.condition;
    if (input.freeDelivery !== undefined) patch.freeDelivery = input.freeDelivery;
    if (input.maxOrderQuantity !== undefined) patch.maxOrderQuantity = input.maxOrderQuantity;
    if (input.weightGrams !== undefined) patch.dimensions = input.weightGrams ? { weight: input.weightGrams, weightUnit: "g", unit: "cm" } : null;

    const updated = await tx
      .update(products)
      .set(patch)
      .where(
        and(
          eq(products.id, input.productId),
          storeShowsProduct(store, ctx.sellerId),
          isNull(products.deletedAt),
          options.status || statusChanges ? eq(products.status, current.status) : undefined,
        ),
      )
      .returning({ id: products.id, sku: products.sku });
    if (!updated.length) {
      if (options.status || statusChanges) throw new AgentProductError("cannot_publish", "The product changed while you were saving it. Nothing was saved: read it and try again.");
      throw new AgentProductError("not_found", "Product not found in this store.");
    }

    const rows = await tx.select().from(productTranslations).where(eq(productTranslations.productId, input.productId));
    const enRow = rows.find((r) => r.locale === "en");
    let productSlug = enRow?.slug || null;
    const copyChanged = input.title || input.description !== undefined || input.content !== undefined || input.bulletPoints || input.seo;
    if (copyChanged) {
      const title = input.title ?? {
        ar: rows.find((r) => r.locale === "ar")?.title || enRow?.title || "Untitled",
        en: enRow?.title || rows.find((r) => r.locale === "ar")?.title || "Untitled",
      };
      if (!productSlug) productSlug = await uniqueSlug(tx, title.en, input.productId);
      const copy: Copy = { title, description: input.description, content: input.content, bulletPoints: input.bulletPoints, seo: input.seo };
      for (const locale of ["en", "ar"] as const) {
        const row = rows.find((r) => r.locale === locale);
        const values = translationValues(copy, locale, productSlug, row ? { metaTitle: input.title ? null : row.metaTitle, metaDescription: row.metaDescription, metaKeywords: row.metaKeywords } : undefined);
        if (row) {
          await tx.update(productTranslations).set(values).where(eq(productTranslations.id, row.id));
        } else {
          await tx.insert(productTranslations).values({
            productId: input.productId,
            locale,
            ...values,
            description: values.description ?? null,
            content: values.content ?? null,
            bulletPoints: values.bulletPoints ?? [],
          });
        }
      }
    }

    if (input.variants) {
      const variantRows = buildVariantRows(input.variants, {
        productSku: updated[0]!.sku ?? current.sku ?? "SKU",
        productImages: images,
        variantImages: variantImagesFor(input.variants, resolved),
        discountEndsAt,
      });
      await syncProductVariants(tx, input.productId, variantRows.map((row) => roundVariantPriceRow(row, rounding)));
    }
    return productSlug ?? "";
  });

  const after = await loadSnapshot(db, ctx.sellerId, input.productId);
  if (after) {
    await syncCategoryProductCountForProductMutation({
      previousCategoryId: before.categoryId,
      nextCategoryId: after.categoryId,
      // Only this write's own status change: whoever else changed it meanwhile counted theirs.
      previousStatus: statusChanges ? current.status : after.status,
      nextStatus: statusChanges ? status : after.status,
    });
  }
  const invalidation = mergeInvalidations(
    invalidateProduct(snapshotOf(before), after ? snapshotOf(after) : null),
    ...(taxonomy.taxonomyChanged ? [invalidateSellerProducts(ctx.sellerId)] : []),
  );
  const finalStatus = (after?.status ?? status) as ProductStatusValue;
  const stored = newPrice ? readAgentPrice(newPrice) : null;
  return {
    productId: input.productId,
    status: finalStatus,
    slug,
    wentLive: statusChanges && status === "active",
    invalidation,
    ...(stored && { savedPrice: { price: stored.price, compareAtPrice: stored.compareAtPrice } }),
  };
}

/** Publish (active) or hide (draft) a product, with the dashboard's rules. */
export async function agentSetProductStatus(
  ctx: AgentProductContext,
  productId: string,
  wanted: "active" | "draft",
): Promise<{ status: ProductStatusValue; changed: boolean; invalidation: CacheInvalidation }> {
  const store = await loadStore(ctx, true);
  const product = await requireProduct(store, ctx.sellerId, productId);
  const empty: CacheInvalidation = { tags: [], paths: [] };
  if (product.status === wanted) return { status: wanted, changed: false, invalidation: empty };
  await assertStatusAllowed(ctx, product, wanted, imageList(product.images).length > 0);

  const before = await loadSnapshot(db, ctx.sellerId, productId);
  const updated = await db
    .update(products)
    .set({ status: wanted, updatedAt: new Date().toISOString() })
    // Only over the status that was checked: Tallaby may have taken the product down meanwhile.
    .where(and(eq(products.id, productId), storeShowsProduct(store, ctx.sellerId), isNull(products.deletedAt), eq(products.status, product.status)))
    .returning({ id: products.id });
  if (!updated.length) throw new AgentProductError("cannot_publish", "The product changed in the meantime. Nothing was saved: read it and try again.");
  if (before) await syncCategoryProductCountForProductChange({ categoryId: before.categoryId, previousStatus: product.status, nextStatus: wanted });
  const after = await loadSnapshot(db, ctx.sellerId, productId);
  return { status: wanted, changed: true, invalidation: invalidateProduct(before ? snapshotOf(before) : null, after ? snapshotOf(after) : null) };
}

/** Move products to Trash (30 days, restorable). Only products this store shows. */
export async function agentTrashProducts(ctx: AgentProductContext, productIds: string[]) {
  const store = await loadStore(ctx, true);
  const visible = await visibleIds(store, ctx.sellerId, productIds);
  return trashProducts(ctx.sellerId, ctx.userId, visible, { inStore: storeShowsProduct(store, ctx.sellerId) });
}

export async function agentRestoreProducts(ctx: AgentProductContext, productIds: string[]) {
  const store = await loadStore(ctx, true);
  const visible = await visibleIds(store, ctx.sellerId, productIds);
  return restoreProducts(ctx.sellerId, visible, { canPublish: ctx.sellerStatus === "approved", inStore: storeShowsProduct(store, ctx.sellerId) });
}

async function visibleIds(store: AgentStore, sellerId: string, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(inArray(products.id, ids), storeShowsProduct(store, sellerId)));
  return rows.map((r) => r.id);
}

// ── Reads ───────────────────────────────────────────────────────────────────

export type AgentProductRow = {
  id: string;
  title: { ar: string | null; en: string | null };
  status: string;
  inTrash: boolean;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  /** False: unlimited stock (0138, F-51); `stock` is then not meaningful. */
  trackStock: boolean;
  variants: number;
  sku: string | null;
  image: string | null;
  storeCategoryId: string | null;
  updatedAt: string | null;
};

/**
 * What the store can still sell of a product: the sum of its variants, or its
 * own quantity when it has none. The number `AgentProductRow.stock` shows.
 */
const sellableStock = sql`coalesce((SELECT sum(sv.stock) FROM ${productVariants} sv WHERE sv.product_id = ${products.id}), trunc(${products.quantity}), 0)`;

/** Stock is counted: not unlimited, pre-order or a bundle (0179 and 0188 turn track_stock off), and no variant is unlimited. */
const stockCounted = sql`(${products.trackStock} AND NOT EXISTS (SELECT 1 FROM ${productVariants} uv WHERE uv.product_id = ${products.id} AND uv.stock IS NULL))`;

type ProductFilters = Pick<AgentSearchProductsInput, "query" | "status" | "storeCategoryId" | "maxStock">;

/** The store's products that match; Trash only when asked for (`withTrash`: both). */
function productFilters(store: AgentStore, sellerId: string, input: ProductFilters, { withTrash = false } = {}) {
  const term = input.query?.trim();
  const pattern = term ? `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  return and(
    storeShowsProduct(store, sellerId),
    input.status === "trash" ? isNotNull(products.deletedAt) : withTrash && !input.status ? undefined : isNull(products.deletedAt),
    input.status === "active" || input.status === "draft" ? eq(products.status, input.status) : undefined,
    // A category covers everything inside it (0171, 0201).
    input.storeCategoryId ? inArray(products.sellerCategoryId, categoryBranchIds(input.storeCategoryId)) : undefined,
    input.maxStock !== undefined ? sql`${stockCounted} AND ${sellableStock} <= ${input.maxStock}` : undefined,
    pattern
      ? or(
          ilike(products.sku, pattern),
          sql`EXISTS (SELECT 1 FROM ${productTranslations} pt WHERE pt.product_id = ${products.id} AND pt.title ILIKE ${pattern})`,
        )
      : undefined,
  );
}

type ProductListQuery = Pick<NonNullable<Parameters<typeof db.query.products.findMany>[0]>, "where" | "orderBy" | "limit" | "offset">;

async function queryProductRows(query: ProductListQuery): Promise<AgentProductRow[]> {
  const rows = await db.query.products.findMany({
    ...query,
    columns: { id: true, status: true, deletedAt: true, price: true, quantity: true, trackStock: true, sku: true, images: true, sellerCategoryId: true, updatedAt: true },
    with: {
      productTranslations: { columns: { locale: true, title: true } },
      productVariants: { columns: { id: true, stock: true, updatedAt: true } },
    },
  });
  return rows.map((p) => {
    const price = readAgentPrice(p.price);
    const first = imageList(p.images)[0];
    const variantStock = p.productVariants.length ? variantStockTotal(p.productVariants.map((v) => ({ stock: v.stock ?? 0 }))) : null;
    return {
      id: p.id,
      title: {
        ar: p.productTranslations.find((t) => t.locale === "ar")?.title ?? null,
        en: p.productTranslations.find((t) => t.locale === "en")?.title ?? null,
      },
      status: p.status,
      inTrash: Boolean(p.deletedAt),
      price: price.price,
      compareAtPrice: price.compareAtPrice,
      stock: variantStock ?? Number(p.quantity ?? 0),
      trackStock: p.trackStock,
      variants: p.productVariants.length,
      sku: p.sku,
      image: first ? productImageUrl(first, supabaseUrl()) : null,
      storeCategoryId: p.sellerCategoryId,
      updatedAt: lastProductChange(p.updatedAt, p.productVariants),
    };
  });
}

export async function agentSearchProducts(
  ctx: AgentProductContext,
  input: AgentSearchProductsInput,
): Promise<{ items: AgentProductRow[]; nextCursor: number | null; total: number }> {
  const store = await loadStore(ctx, false);
  const where = productFilters(store, ctx.sellerId, input);
  const [items, [counted]] = await Promise.all([
    queryProductRows({ where, orderBy: [desc(products.updatedAt), desc(products.id)], limit: input.limit, offset: input.cursor }),
    db.select({ total: count() }).from(products).where(where),
  ]);
  const nextCursor = input.cursor + items.length < (counted?.total ?? 0) ? input.cursor + items.length : null;
  return { items, nextCursor, total: counted?.total ?? 0 };
}

/**
 * When a product or one of its variants last changed, as the webhook counts it:
 * a sale or a price change of a variant touches only the variant.
 * `product_variants.updated_at` has no time zone and holds UTC.
 */
const productChangedAt = sql`GREATEST(coalesce(${products.updatedAt}, to_timestamp(0)), (SELECT max(cv.updated_at) AT TIME ZONE 'UTC' FROM ${productVariants} cv WHERE cv.product_id = ${products.id}))`;
const productAddedAt = sql`coalesce(${products.createdAt}, to_timestamp(0))`;

/**
 * The store's products for the public API, by keyset: newest first, or with
 * `updatedSince` oldest change first, products in Trash included (a copy must
 * learn that they left). `key` is the sort value of a row, for the next page's
 * `after`. Bounded by the store's own products, like every list here.
 */
export async function agentListProducts(
  ctx: AgentProductContext,
  input: ProductFilters & { updatedSince?: string; after?: { key: string; id: string } | null; limit: number },
): Promise<{ row: AgentProductRow; key: string }[]> {
  const store = await loadStore(ctx, false);
  const bySync = input.updatedSince !== undefined;
  const key = bySync ? productChangedAt : productAddedAt;
  const found = await db
    // Nested: a one-table select strips the table name from a field's top-level columns.
    .select({ id: products.id, key: sql<string>`${sql`${key}`}::text` })
    .from(products)
    .where(
      and(
        productFilters(store, ctx.sellerId, input, { withTrash: bySync }),
        bySync ? sql`${key} >= ${input.updatedSince}::timestamptz` : undefined,
        input.after ? sql`(${key}, ${products.id}) ${bySync ? sql`>` : sql`<`} (${input.after.key}::timestamptz, ${input.after.id}::uuid)` : undefined,
      ),
    )
    .orderBy(...(bySync ? [asc(key), asc(products.id)] : [desc(key), desc(products.id)]))
    .limit(input.limit);
  if (!found.length) return [];
  const rows = await queryProductRows({ where: and(eq(products.sellerId, ctx.sellerId), inArray(products.id, found.map((r) => r.id))) });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return found.flatMap(({ id, key: sortKey }) => {
    const row = byId.get(id);
    return row ? [{ row, key: sortKey }] : [];
  });
}

export async function agentGetProduct(ctx: AgentProductContext, productId: string) {
  const store = await loadStore(ctx, false);
  const product = await db.query.products.findFirst({
    where: and(eq(products.id, productId), storeShowsProduct(store, ctx.sellerId)),
    with: {
      productTranslations: true,
      productVariants: { orderBy: [asc(productVariants.position)] },
      category: { columns: { id: true, name: true, nameAr: true } },
    },
  });
  if (!product) throw new AgentProductError("not_found", "Product not found in this store.");

  const base = supabaseUrl();
  const price = readAgentPrice(product.price);
  const translation = (locale: "ar" | "en") => {
    const t = product.productTranslations.find((r) => r.locale === locale);
    return t
      ? {
          title: t.title,
          description: t.description,
          content: t.content,
          bulletPoints: Array.isArray(t.bulletPoints) ? t.bulletPoints : [],
          metaTitle: t.metaTitle,
          metaDescription: t.metaDescription,
          keywords: t.metaKeywords ?? [],
        }
      : null;
  };
  const [storeCategory] = product.sellerCategoryId
    ? await db
        .select({
          id: sellerProductCategories.id,
          name: sellerProductCategories.name,
          nameAr: sellerProductCategories.nameAr,
          // The category it sits directly in (0171); null for a main category.
          parentId: sellerProductCategories.parentId,
          parentName: sql<string | null>`${sql`(SELECT p.name FROM ${sellerProductCategories} p WHERE p.id = ${sellerProductCategories.parentId})`}`,
        })
        .from(sellerProductCategories)
        .where(and(eq(sellerProductCategories.id, product.sellerCategoryId), taxonomyInStore(sellerProductCategories, taxonomyOf(ctx, store))))
        .limit(1)
    : [];
  const enSlug = product.productTranslations.find((r) => r.locale === "en")?.slug ?? null;
  // A bundle's items, read-only (0188, F-07f): bundles are edited in the dashboard only.
  const bundleRows = product.isBundle ? ((await loadBundleItems(store.id, [product.id], { locale: "en" })).get(product.id) ?? []) : null;
  const dims = product.dimensions && typeof product.dimensions === "object" ? (product.dimensions as Record<string, unknown>) : null;

  return {
    id: product.id,
    status: product.status,
    inTrash: Boolean(product.deletedAt),
    sku: product.sku,
    slug: enSlug,
    url: enSlug && store.subdomain ? `${storeUrl(store.subdomain)}/products/${enSlug}` : null,
    price: price.price,
    compareAtPrice: price.compareAtPrice,
    discountEndsAt: price.discountEndsAt,
    quantity: Number(product.quantity ?? 0),
    trackStock: product.trackStock,
    isBundle: product.isBundle,
    /** A bundle's items (null = not a bundle) and how many bundles can be sold now (null = unlimited). */
    bundleItems: bundleRows
      ? bundleRows.map((item) => ({ productId: item.productId, variantId: item.variantId, sku: item.sku, name: item.name, variantName: item.variantName, quantity: item.quantity }))
      : null,
    bundleAvailable: bundleRows ? (bundleRows.some((item) => item.storeId !== store.id) ? 0 : bundleAvailability(bundleRows)) : null,
    images: imageList(product.images).map((path) => productImageUrl(path, base)),
    category: product.category ? { id: product.category.id, name: product.category.name, nameAr: product.category.nameAr } : null,
    storeCategory: storeCategory ?? null,
    condition: product.condition,
    freeDelivery: product.freeDelivery,
    maxOrderQuantity: product.maxOrderQuantity,
    weightGrams: dims && typeof dims.weight === "number" && (dims.weightUnit ?? "g") === "g" ? dims.weight : null,
    copy: { ar: translation("ar"), en: translation("en") },
    variants: product.productVariants.map((v) => {
      const vp = readAgentPrice(v.price);
      const localized = v.localized && typeof v.localized === "object" ? (v.localized as Record<string, Record<string, string>>) : {};
      return {
        id: v.id,
        title: { ar: localized.ar?.title ?? null, en: localized.en?.title ?? v.title },
        options: { ar: [localized.ar?.option1, localized.ar?.option2, localized.ar?.option3].filter(Boolean), en: [v.option1, v.option2, v.option3].filter(Boolean) },
        price: vp.price,
        compareAtPrice: vp.compareAtPrice,
        stock: v.stock ?? 0,
        sku: v.sku,
        isDefault: v.isDefault ?? false,
        image: v.imageUrl ? productImageUrl(v.imageUrl, base) : null,
      };
    }),
    createdAt: product.createdAt,
    updatedAt: lastProductChange(product.updatedAt, product.productVariants),
  };
}

export async function agentListStoreCategories(ctx: AgentProductContext) {
  const store = await loadStore(ctx, false);
  // The store's list (F-87d: the seller's before the split, the store's after it). After the split the count is this store's products only.
  const inThisStore = store.catalogSplit
    ? sql` AND ${aliasedProductShownInStore("p", { storeId: store.id, catalogSplit: true })}`
    : sql``;
  const rows = await db
    .select({
      id: sellerProductCategories.id,
      name: sellerProductCategories.name,
      nameAr: sellerProductCategories.nameAr,
      tallabyCategoryId: sellerProductCategories.sourceCategoryId,
      // The category it sits directly in (0171); null for a main category.
      parentId: sellerProductCategories.parentId,
      position: sellerProductCategories.position,
      // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
      products: sql<number>`${sql`(SELECT count(*)::int FROM ${products} p WHERE p.seller_category_id = ${sellerProductCategories.id} AND p.deleted_at IS NULL${inThisStore})`}`,
    })
    .from(sellerProductCategories)
    .where(taxonomyInStore(sellerProductCategories, taxonomyOf(ctx, store)))
    .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt))
    .limit(SELLER_CATEGORIES_MAX_ITEMS);
  // Tree order: each category, then everything inside it. `products` counts the ones directly in it.
  const nameOf = new Map(rows.map((row) => [row.id, row.name]));
  const paths = categoryPaths(rows);
  return flattenCategoryTree(rows).map((row) => ({
    ...row,
    parentName: row.parentId ? (nameOf.get(row.parentId) ?? null) : null,
    /** From its main category down to itself; `pathAr` takes the other name where there is no Arabic one. */
    path: paths.get(row.id)!.map((step) => step.name),
    pathAr: paths.get(row.id)!.map((step) => step.nameAr ?? step.name),
  }));
}

/** Tallaby's category pack, searched in Arabic and English (the required categoryId on a product). */
export async function agentSearchCategories(ctx: AgentProductContext, query: string, productKind: ProductKind = "physical") {
  await loadStore(ctx, false);
  const pattern = `%${query.trim().slice(0, 80).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      nameAr: categories.nameAr,
      // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
      parent: sql<string | null>`${sql`(SELECT p.name FROM ${categories} p WHERE p.id = ${categories.parentId})`}`,
      parentAr: sql<string | null>`${sql`(SELECT p.name_ar FROM ${categories} p WHERE p.id = ${categories.parentId})`}`,
    })
    .from(categories)
    // F-108e: only the categories of that product type (physical by default, like every product the tools create).
    .where(and(eq(categories.productKind, productKind), or(ilike(categories.name, pattern), ilike(categories.nameAr, pattern))))
    .orderBy(desc(categories.productCount), asc(categories.name))
    .limit(15);
  return rows.filter((r) => r.name || r.nameAr);
}
