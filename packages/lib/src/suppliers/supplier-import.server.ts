import {
  and,
  categories,
  db,
  desc,
  eq,
  inArray,
  productCosts,
  products,
  productTranslations,
  productVariants,
  sql,
  supplierProducts,
} from "@workspace/db";
import { setStockContext } from "@workspace/db/inventory";
import { z } from "zod";
import type { SupplierProvider } from "../integrations/registry";
import { freeSlug, type ShopifyImportDeps } from "../integrations/shopify-import.server";
import { htmlToSummary, slugifyHandle } from "../integrations/shopify.lib";
import { ownStoreStatus, UUID_RE, type IntegrationResult } from "../integrations/store-integrations.server";
import { formatDecimal } from "../orders/place-order.lib";
import { countImageImportBytes, reserveImageImport } from "../products/image-imports.server";
import { cairoToday } from "../products/preorder.lib";
import { roundPricePayload } from "../products/price-rounding-payload.lib";
import type { PriceRoundingRule } from "../products/price-rounding.lib";
import { loadStorePriceRounding } from "../products/price-rounding.server";
import {
  callSupplier,
  getSupplierAccount,
  openSupplier,
  recordSupplierCall,
  type SupplierAccount,
  type SupplierContext,
  type SupplierDeps,
} from "./supplier-connection.server";
import { fetchSupplierImage } from "./supplier-image.server";
import {
  groupSupplierProducts,
  SUPPLIER_STOCK,
  supplierCost,
  supplierMarginSchema,
  supplierSalePrice,
  type SupplierMargin,
} from "./supplier-products.lib";
import type { SupplierAdapter, SupplierCallError, SupplierProduct, SupplierResult } from "./supplier.types";

/**
 * A supplier's products in a store (ROADMAP.md F-99): search, add as drafts,
 * unlink. Prices always come from the supplier again; the browser sends only
 * ids. A supplier id is in a store once (`supplier_products`), so adding twice
 * is safe.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const MAX_IMAGES = 10;
const MAX_HTML = 50_000;

const addInputSchema = z.object({
  supplierProductIds: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
  margin: supplierMarginSchema,
  categoryId: z.string().regex(UUID_RE),
});

export type SupplierImportInput = z.infer<typeof addInputSchema>;
export type SupplierImportDeps = SupplierDeps & ShopifyImportDeps & { fetchImpl?: typeof fetch };

export type SupplierImportItem = {
  name: string;
  /** `linked_again`: the seller had unlinked it; the same product follows the supplier again. */
  status: "created" | "already_added" | "linked_again" | "in_trash" | "failed";
  productId?: string;
};

type OpenAccount = { adapter: SupplierAdapter; account: SupplierAccount };

/** The connected account and its adapter, or null when nothing may be asked of the supplier. */
async function openAccount(ctx: SupplierContext, provider: SupplierProvider, deps: SupplierDeps): Promise<OpenAccount | null> {
  const adapter = await openSupplier(provider, deps);
  if (!adapter) return null;
  const account = await getSupplierAccount(ctx.sellerId, ctx.storeId, provider);
  return account?.status === "connected" ? { adapter, account } : null;
}

async function ask<T>({ account }: OpenAccount, call: () => Promise<SupplierResult<T>>): Promise<SupplierResult<T>> {
  const answer = await callSupplier(call);
  await recordSupplierCall(account, answer.ok ? "ok" : answer.error);
  return answer;
}

type ExistingLink = { productId: string; inTrash: boolean; purged: boolean; unlinked: boolean };

/** The store's links for these supplier ids. */
async function findLinks(ctx: SupplierContext, provider: SupplierProvider, ids: string[]): Promise<Map<string, ExistingLink>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({
      id: supplierProducts.supplierProductId,
      productId: supplierProducts.productId,
      unlinkedAt: supplierProducts.unlinkedAt,
      deletedAt: products.deletedAt,
      purgedAt: products.purgedAt,
    })
    .from(supplierProducts)
    .innerJoin(products, eq(products.id, supplierProducts.productId))
    .where(
      and(
        eq(supplierProducts.storeId, ctx.storeId),
        eq(supplierProducts.sellerId, ctx.sellerId),
        eq(supplierProducts.provider, provider),
        inArray(supplierProducts.supplierProductId, ids),
      ),
    );
  return new Map(
    rows.map((row) => [
      row.id,
      { productId: row.productId, inTrash: row.deletedAt !== null, purged: row.purgedAt !== null, unlinked: row.unlinkedAt !== null },
    ]),
  );
}

export async function searchSupplierProducts(
  ctx: SupplierContext,
  provider: SupplierProvider,
  query: { text?: string; cursor: string | null },
  deps: SupplierDeps = {},
): Promise<IntegrationResult<{ groups: { products: SupplierProduct[]; added: boolean }[]; nextCursor: string | null }, "not_connected" | SupplierCallError>> {
  const open = await openAccount(ctx, provider, deps);
  if (!open) return { success: false, error: "not_connected" };
  const text = query.text?.trim().slice(0, 100) || undefined;
  const page = await ask(open, () => open.adapter.searchProducts(open.account.secret, { text, cursor: query.cursor }));
  if (!page.ok) return { success: false, error: page.error };

  const existing = await findLinks(ctx, provider, page.data.products.map((product) => product.id));
  const added = (product: SupplierProduct) => {
    const link = existing.get(product.id);
    return Boolean(link && !link.purged && !link.unlinked);
  };
  return {
    success: true,
    data: {
      groups: groupSupplierProducts(page.data.products).map((group) => ({ products: group, added: group.some(added) })),
      nextCursor: page.data.nextCursor,
    },
  };
}

/** Saves what the product costs from today (Cairo) on; an unchanged cost writes nothing. */
export async function writeSupplierCost(tx: Tx, productId: string, costPiastres: number, currency: string): Promise<void> {
  const cost = formatDecimal(costPiastres / 100);
  const [latest] = await tx
    .select({ cost: productCosts.cost, currency: productCosts.currency })
    .from(productCosts)
    .where(eq(productCosts.productId, productId))
    .orderBy(desc(productCosts.effectiveFrom))
    .limit(1);
  if (latest && latest.cost === cost && latest.currency === currency) return;
  await tx
    .insert(productCosts)
    .values({ productId, effectiveFrom: cairoToday(), cost, currency })
    .onConflictDoUpdate({
      target: [productCosts.productId, productCosts.effectiveFrom],
      set: { cost: sql`excluded.cost`, currency: sql`excluded.currency`, updatedAt: sql`now()` },
    });
}

function priceOf(product: SupplierProduct, margin: SupplierMargin, rounding: PriceRoundingRule | null) {
  const amount = supplierSalePrice(product.minPricePiastres, margin) / 100;
  const price = { base: amount, list: amount, final: amount, discountType: null, discountValue: null, discountEndsAt: null };
  const rounded = roundPricePayload(price, rounding);
  // The store's rounding rule may go down, but never under what the supplier accepts.
  return rounded.final * 100 >= product.minPricePiastres ? rounded : price;
}

/** Photo path per supplier product id; a photo that fails is left out. */
async function savePhotos(ctx: SupplierContext, group: SupplierProduct[], adapter: SupplierAdapter, deps: SupplierImportDeps) {
  const urls = [...new Set([...group.map((product) => product.imageUrls[0]), ...group.flatMap((product) => product.imageUrls)])]
    .filter((url): url is string => Boolean(url))
    .slice(0, Math.max(MAX_IMAGES, group.length));
  const paths = new Map<string, string>();
  for (const url of urls) {
    if (!(await reserveImageImport(ctx.sellerId))) break;
    const image = await fetchSupplierImage(url, adapter.imageHosts, { fetchImpl: deps.fetchImpl });
    if (!image.ok || !(await countImageImportBytes(ctx.sellerId, image.bytes.byteLength))) continue;
    const path = await deps.uploadImage(image.bytes, image.contentType, image.ext).catch(() => null);
    if (path) paths.set(url, path);
  }
  return paths;
}

const optionTitle = (product: SupplierProduct) => product.options.map((option) => option.value).join(" / ");

/** One draft with its options, texts, cost and links. Null when another request added it first. */
async function insertProduct(
  ctx: SupplierContext,
  provider: SupplierProvider,
  group: SupplierProduct[],
  input: SupplierImportInput,
  rounding: PriceRoundingRule | null,
  photos: Map<string, string>,
  deps: SupplierImportDeps,
): Promise<string | null> {
  const first = group[0]!;
  const hasOptions = group.length > 1;
  // One option on its own is a plain product that says which one it is.
  const name = hasOptions || first.options.length === 0 ? first.name.trim() : `${first.name.trim()} - ${optionTitle(first)}`;
  const title = name.slice(0, 250);
  const html = first.descriptionHtml ? deps.sanitizeHtml(first.descriptionHtml.slice(0, MAX_HTML)) : null;
  const skuOf = (product: SupplierProduct) => `${provider}-${product.id}`;
  const slug = await freeSlug(db, slugifyHandle(title, skuOf(first)), first.id);
  const stockOf = (product: SupplierProduct) => (product.available ? SUPPLIER_STOCK : 0);
  const images = [...photos.values()].slice(0, MAX_IMAGES);

  return db.transaction(async (tx) => {
    // Requests for one store add products one after another, so the same product can't be added twice.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`supplier-import:${ctx.storeId}`}, 0))`);
    const ids = group.map((product) => product.id);
    const mine = and(eq(supplierProducts.storeId, ctx.storeId), eq(supplierProducts.provider, provider), inArray(supplierProducts.supplierProductId, ids));
    const [taken] = await tx
      .select({ id: supplierProducts.id })
      .from(supplierProducts)
      .innerJoin(products, eq(products.id, supplierProducts.productId))
      .where(and(mine, sql`${products.purgedAt} IS NULL`))
      .limit(1);
    if (taken) return null;
    // Links of a product deleted for good, whose row stays for its old orders.
    await tx.delete(supplierProducts).where(mine);

    await setStockContext(tx, { reason: "import", actorId: ctx.actorId, storeId: ctx.storeId });
    const values = {
      sellerId: ctx.sellerId,
      storeId: ctx.storeId,
      categoryId: input.categoryId,
      status: "draft" as const,
      addedVia: "supplier",
      quantity: String(group.reduce((sum, product) => sum + stockOf(product), 0)),
      price: priceOf(first, input.margin, rounding),
      images: images.length > 0 ? images : null,
    };
    const insert = (sku: string) =>
      tx.insert(products).values({ ...values, sku }).onConflictDoNothing().returning({ id: products.id });
    // The SKU may be taken by the seller's own product, or by the one deleted for good.
    const [created] = [...(await insert(skuOf(first)))];
    const [product] = created ? [created] : await insert(`${skuOf(first)}-${Date.now().toString(36)}`);
    if (!product) throw new Error("sku_taken");

    const variantIds = new Map<string, string>();
    if (hasOptions) {
      const rows = await tx
        .insert(productVariants)
        .values(
          group.map((item, index) => {
            const path = photos.get(item.imageUrls[0] ?? "") ?? null;
            const [option1 = null, option2 = null, option3 = null] = item.options.map((option) => option.value.slice(0, 100));
            return {
              productId: product.id,
              title: optionTitle(item).slice(0, 250),
              sku: skuOf(item),
              price: priceOf(item, input.margin, rounding),
              stock: stockOf(item),
              imageUrl: path,
              images: path ? [path] : null,
              isDefault: index === 0,
              position: index + 1,
              option1,
              option2,
              option3,
            };
          }),
        )
        .returning({ id: productVariants.id, position: productVariants.position });
      for (const row of rows) variantIds.set(group[row.position! - 1]!.id, row.id);
    }

    await tx.insert(productTranslations).values(
      (["en", "ar"] as const).map((locale) => ({
        productId: product.id,
        locale,
        title,
        description: htmlToSummary(html),
        content: html,
        bulletPoints: [],
        slug,
      })),
    );
    await tx.insert(supplierProducts).values(
      group.map((item) => ({
        storeId: ctx.storeId,
        sellerId: ctx.sellerId,
        provider,
        supplierProductId: item.id,
        productId: product.id,
        variantId: variantIds.get(item.id) ?? null,
        cost: formatDecimal(supplierCost(item) / 100),
        minPrice: formatDecimal(item.minPricePiastres / 100),
        currency: item.currency,
        available: item.available,
        lastSyncedAt: sql`now()`,
      })),
    );
    await writeSupplierCost(tx, product.id, Math.max(...group.map(supplierCost)), first.currency);
    return product.id;
  });
}

async function linkAgain(ctx: SupplierContext, productId: string): Promise<void> {
  await db
    .update(supplierProducts)
    // Checked again at the next sync, before anything else.
    .set({ unlinkedAt: null, lastSyncedAt: null, updatedAt: sql`now()` })
    .where(and(eq(supplierProducts.productId, productId), eq(supplierProducts.storeId, ctx.storeId), eq(supplierProducts.sellerId, ctx.sellerId)));
}

/**
 * Adds up to 20 supplier products to the store as drafts. Every product gets
 * its own result; one that fails never stops the others.
 */
export async function addSupplierProducts(
  ctx: SupplierContext,
  provider: SupplierProvider,
  rawInput: SupplierImportInput,
  deps: SupplierImportDeps,
): Promise<IntegrationResult<SupplierImportItem[], "not_connected" | "store_read_only" | "invalid_input" | "invalid_category" | SupplierCallError>> {
  const parsed = addInputSchema.safeParse(rawInput);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const input = parsed.data;
  const open = await openAccount(ctx, provider, deps);
  if (!open) return { success: false, error: "not_connected" };
  const store = await ownStoreStatus(db, ctx.sellerId, ctx.storeId);
  if (store?.status !== "active") return { success: false, error: "store_read_only" };
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, input.categoryId), eq(categories.productKind, "physical")));
  if (!category) return { success: false, error: "invalid_category" };

  const ids = [...new Set(input.supplierProductIds)];
  const answer = await ask(open, () => open.adapter.getProducts(open.account.secret, ids));
  if (!answer.ok) return { success: false, error: answer.error };
  const byId = new Map(answer.data.map((product) => [product.id, product]));
  const found = ids.flatMap((id) => byId.get(id) ?? []);
  const rounding = await loadStorePriceRounding(ctx.sellerId, ctx.storeId);

  const existingItem = async (group: SupplierProduct[]): Promise<Omit<SupplierImportItem, "name"> | null> => {
    const links = [...(await findLinks(ctx, provider, group.map((product) => product.id))).values()].filter((link) => !link.purged);
    const link = links[0];
    if (!link) return null;
    if (link.inTrash) return { status: "in_trash", productId: link.productId };
    if (!links.some((item) => item.unlinked)) return { status: "already_added", productId: link.productId };
    await linkAgain(ctx, link.productId);
    return { status: "linked_again", productId: link.productId };
  };
  const addOne = async (group: SupplierProduct[]): Promise<Omit<SupplierImportItem, "name">> => {
    const existing = await existingItem(group);
    if (existing) return existing;
    if (group.some((product) => product.currency !== open.account.currency)) return { status: "failed" };
    const photos = await savePhotos(ctx, group, open.adapter, deps);
    const productId = await insertProduct(ctx, provider, group, input, rounding, photos, deps);
    return productId ? { status: "created", productId } : ((await existingItem(group)) ?? { status: "failed" });
  };

  const items: SupplierImportItem[] = [];
  for (const group of groupSupplierProducts(found)) {
    const name = group[0]!.name.trim().slice(0, 120);
    items.push({ name, ...(await addOne(group).catch(() => ({ status: "failed" as const }))) });
  }
  for (const id of ids) if (!byId.has(id)) items.push({ name: id, status: "failed" });
  return { success: true, data: items };
}

/** The product and its options become ordinary ones: no more updates, and its orders ship like any other. */
export async function unlinkSupplierProduct(ctx: SupplierContext, productId: string): Promise<boolean> {
  if (!UUID_RE.test(productId) || !UUID_RE.test(ctx.storeId)) return false;
  const rows = await db
    .update(supplierProducts)
    .set({ unlinkedAt: sql`now()`, updatedAt: sql`now()` })
    .where(
      and(
        eq(supplierProducts.productId, productId),
        eq(supplierProducts.storeId, ctx.storeId),
        eq(supplierProducts.sellerId, ctx.sellerId),
        sql`${supplierProducts.unlinkedAt} IS NULL`,
      ),
    )
    .returning({ id: supplierProducts.id });
  return rows.length > 0;
}
