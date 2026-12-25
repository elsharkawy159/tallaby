"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireProductSeller, requireProductStore } from "@/lib/products/product-store.server";
import { createSharedRateLimiter } from "@workspace/redis";
import {
  addBatchInputSchema,
  findExistingInputSchema,
  mapColumnsInputSchema,
  type AddBatchResult,
  type BulkErrorCode,
  type BulkStatus,
  type MapColumnsResult,
} from "./from-file.dto";
import { findExistingSkus, loadBulkStatus, mapColumns, runBulkBatch } from "./from-file-run.server";
import { STORE_PRODUCTS_PATTERN } from "@/lib/products/product-routes.lib";

/**
 * Server actions for "add many products from a file" (PLAN.md AI-3). The seller
 * always comes from the session; the input is parsed with zod and never trusted.
 * Adding takes the page's store id (F-87c; createProduct checks it against
 * the session and writes products.store_id); the rest is per account until the
 * catalog split. Staff (F-09d): the page's store id (optional, last) gives a
 * staff member with products.manage the OWNER's account, so AI spends the
 * owner's credits under the owner's daily cap. An action, not a route: createProduct
 * refreshes caches with updateTag, which Next allows only in server actions.
 */

/** Bursts only; the daily cap and credits are the real limits. */
const mapLimiter = createSharedRateLimiter({ name: "ai-from-file-map", limit: 10, windowMs: 60_000 });
const batchLimiter = createSharedRateLimiter({ name: "ai-from-file-batch", limit: 40, windowMs: 60_000 });

const accessFailure = (error: unknown): { ok: false; error: BulkErrorCode } => {
  if (isAccessError(error)) return { ok: false, error: "unauthorized" };
  // Never the row contents: only what went wrong.
  console.error("[ai] bulk action failed", error instanceof Error ? error.message : error);
  return { ok: false, error: "failed" };
};

export async function getBulkStatusAction(storeId?: unknown): Promise<BulkStatus> {
  try {
    const seller = await requireProductSeller(storeId, "products.manage");
    return await loadBulkStatus(seller.sellerId);
  } catch (error) {
    return accessFailure(error);
  }
}

export async function mapColumnsAction(input: unknown, storeId?: unknown): Promise<MapColumnsResult> {
  try {
    const seller = await requireProductSeller(storeId, "products.manage", { forWrite: true });
    const parsed = mapColumnsInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    if (!(await mapLimiter.consume(seller.sellerId)).ok) return { ok: false, error: "rateLimited" };
    return await mapColumns(seller.sellerId, parsed.data);
  } catch (error) {
    return accessFailure(error);
  }
}

/** So the confirm screen can leave out rows an earlier run of this file already added. */
export async function findExistingSkusAction(
  input: unknown,
  storeId?: unknown,
): Promise<{ ok: true; existing: string[] } | { ok: false; error: BulkErrorCode }> {
  try {
    const seller = await requireProductSeller(storeId, "products.manage");
    const parsed = findExistingInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const existing = await findExistingSkus(seller.sellerId, parsed.data.skus);
    return { ok: true, existing: existing.map((entry) => entry.sku) };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function addBatchAction(storeId: unknown, input: unknown): Promise<AddBatchResult> {
  try {
    // A staff member of this shared store acts with the OWNER's account (F-09d); the owner path is unchanged.
    const seller = await requireProductSeller(storeId, "products.manage", { forWrite: true });
    const { store } = await requireProductStore(storeId, { staff: "products.manage" });
    const parsed = addBatchInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    if (!(await batchLimiter.consume(seller.sellerId)).ok) return { ok: false, error: "rateLimited" };
    const result = await runBulkBatch(seller.sellerId, parsed.data, { storeId: store.id });
    // Each createProduct refreshes its own product's caches; this is the seller's list.
    revalidateDashboardPath(STORE_PRODUCTS_PATTERN, "page");
    return result;
  } catch (error) {
    return accessFailure(error);
  }
}
