/**
 * Admin › Tallaby Souq (docs/plans/souq-marketplace.md §8, D8; ROADMAP.md
 * F-118h): Tallaby hides a product or a whole store from Souq.
 *
 * - A product hide is a `souq_product_exclusions` row with `hidden_by = 'admin'`
 *   (0195). It replaces a seller row for the same product, and the seller's
 *   switch never removes it (souq-seller.server.ts). Unhide deletes only the
 *   admin row, so the product is listed again.
 * - A store hide is a `souq_store_exclusions` row (Admin only, optional reason
 *   ≤ 500).
 *
 * Every write re-checks the actor in the database (`assertAdminActor`), reads
 * the product's or store's real seller and store from the database (never from
 * the client) and writes one `admin_audit_log` row in the same transaction. A
 * no-op (already hidden, already listed) writes nothing. The caller purges
 * `souq:catalog` when `changed` is true. Reads are not cached (Admin pages).
 */
import type { SQL } from "drizzle-orm";
import { db, sql } from "@workspace/db";
import { reasonOrDefault } from "../admin/admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "../admin/guard.server";
import { getSouqExclusionTables, souqStoreFactsSql, type SouqExclusionTables } from "./souq-seller.server";
import { souqProductGap, souqStoreEligibility, type SouqStoreEligibility } from "./souq-seller.lib";
import { refreshSouqListingAfterShow } from "./souq-snapshot.server";
import { souqContentFlagSql } from "./souq-sql.server";

type Row = Record<string, unknown>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Longest store-hide reason (0195's CHECK). */
export const SOUQ_STORE_REASON_MAX = 500;

async function rows(q: Queryable, query: SQL): Promise<Row[]> {
  return Array.from((await q.execute(query)) as Iterable<Row>);
}

async function exclusionTables(q: Queryable): Promise<SouqExclusionTables> {
  if (q === db) return getSouqExclusionTables();
  const [row] = await rows(
    q,
    sql`SELECT to_regclass('public.souq_product_exclusions') IS NOT NULL AS products,
      to_regclass('public.souq_store_exclusions') IS NOT NULL AS stores`,
  );
  return { products: row?.products === true, stores: row?.stores === true };
}

/* ------------------------------------------------------------------ reads */

/**
 * Why a product can't show on Souq, product side (the store side is `SouqStoreEligibility`).
 * `adult` / `restricted`: the content filter blocks it (F-118j).
 */
export type SouqAdminProductBlocker = "no_store" | "trashed" | "not_active" | "adult" | "restricted" | "photo" | "category" | null;

export type SouqAdminProductState = {
  /** 0195 is applied (the product table exists). */
  available: boolean;
  sellerId: string;
  storeId: string | null;
  /** null = no exclusion row; 'seller' = the seller's switch is off; 'admin' = Tallaby hid it. */
  hiddenBy: "seller" | "admin" | null;
  /** The store's state ignoring nothing (a store hidden by Tallaby reads `hidden_by_admin`). */
  store: SouqStoreEligibility | null;
  blocker: SouqAdminProductBlocker;
  /** Shows on Souq (before the split dedupe, which may show an older store's copy instead). */
  listed: boolean;
};

export function souqAdminProductSql(input: { productId: string; productTable: boolean }): SQL {
  const hidden = input.productTable
    ? sql`(SELECT x.hidden_by FROM souq_product_exclusions x WHERE x.product_id = p.id AND x.store_id = p.store_id LIMIT 1)`
    : sql`NULL::text`;
  return sql`SELECT p.id, p.seller_id, p.store_id, p.status, (p.deleted_at IS NOT NULL) AS trashed,
      (jsonb_typeof(p.images) = 'array' AND jsonb_array_length(p.images) > 0) AS has_image,
      (p.category_id IS NOT NULL) AS has_category,
      ${souqContentFlagSql({ id: sql.raw("p.id"), categoryId: sql.raw("p.category_id") })} AS content_flag,
      ${hidden} AS hidden_by
    FROM products p
    WHERE p.id = ${input.productId}`;
}

function storeEligibilityFrom(row: Row | undefined): SouqStoreEligibility | null {
  if (!row) return null;
  return souqStoreEligibility({
    storeStatus: String(row.store_status ?? ""),
    siteStatus: String(row.site_status ?? ""),
    currency: String(row.currency ?? "EGP"),
    sellerStatus: String(row.seller_status ?? ""),
    activated: row.activated === true,
    hiddenByAdmin: row.hidden_by_admin === true,
    adultHeavy: row.adult_heavy === true,
  });
}

/** One product's Souq state for Admin's product page; null when the product doesn't exist. */
export async function getSouqAdminProductState(productId: string): Promise<SouqAdminProductState | null> {
  if (typeof productId !== "string" || !UUID_RE.test(productId)) return null;
  const tables = await getSouqExclusionTables();
  const [row] = await rows(db, souqAdminProductSql({ productId, productTable: tables.products }));
  if (!row) return null;
  const sellerId = String(row.seller_id);
  const storeId = typeof row.store_id === "string" ? row.store_id : null;
  const [facts] = storeId ? await rows(db, souqStoreFactsSql({ sellerId, storeId, storeTable: tables.stores })) : [];
  const store = storeEligibilityFrom(facts);
  const hiddenBy = row.hidden_by === "seller" || row.hidden_by === "admin" ? row.hidden_by : null;
  const blocker: SouqAdminProductBlocker = !storeId
    ? "no_store"
    : row.trashed === true
      ? "trashed"
      : row.status !== "active"
        ? "not_active"
        : row.content_flag === "adult" || row.content_flag === "restricted"
          ? row.content_flag
          : souqProductGap({ hasImage: row.has_image === true, hasCategory: row.has_category === true });
  return {
    available: tables.products,
    sellerId,
    storeId,
    hiddenBy,
    store,
    blocker,
    listed: store === "listed" && blocker === null && hiddenBy === null,
  };
}

export type SouqAdminStoreState = {
  /** 0195 is applied (the store table exists). */
  available: boolean;
  hidden: { reason: string | null; createdAt: string | null } | null;
  /** The store's state as if Tallaby hadn't hidden it: why it wouldn't show anyway. */
  eligibility: SouqStoreEligibility;
  /** Products hidden one by one in this store. */
  hiddenProducts: { bySeller: number; byAdmin: number };
};

/** One store's Souq state for Admin's store page; null when the store doesn't exist. */
export async function getSouqAdminStoreState(storeId: string): Promise<SouqAdminStoreState | null> {
  if (typeof storeId !== "string" || !UUID_RE.test(storeId)) return null;
  const tables = await getSouqExclusionTables();
  const [store] = await rows(db, sql`SELECT seller_id FROM stores WHERE id = ${storeId} AND deleted_at IS NULL`);
  if (!store) return null;
  const sellerId = String(store.seller_id);
  const [facts, hiddenRows, counts] = await Promise.all([
    rows(db, souqStoreFactsSql({ sellerId, storeId, storeTable: false })),
    tables.stores
      ? rows(db, sql`SELECT reason, created_at FROM souq_store_exclusions WHERE store_id = ${storeId}`)
      : Promise.resolve([] as Row[]),
    tables.products
      ? rows(
          db,
          sql`SELECT count(*) FILTER (WHERE hidden_by = 'seller') AS by_seller, count(*) FILTER (WHERE hidden_by = 'admin') AS by_admin
            FROM souq_product_exclusions WHERE store_id = ${storeId}`,
        )
      : Promise.resolve([] as Row[]),
  ]);
  const eligibility = storeEligibilityFrom(facts[0]);
  if (!eligibility) return null;
  const hiddenRow = hiddenRows[0];
  const count = (value: unknown) => Math.trunc(Number(value) || 0);
  return {
    available: tables.stores,
    hidden: hiddenRow
      ? {
          reason: typeof hiddenRow.reason === "string" ? hiddenRow.reason : null,
          createdAt: hiddenRow.created_at == null ? null : String(hiddenRow.created_at),
        }
      : null,
    eligibility,
    hiddenProducts: { bySeller: count(counts[0]?.by_seller), byAdmin: count(counts[0]?.by_admin) },
  };
}

/* ----------------------------------------------------------------- writes */

export type SouqAdminWriteError = "not_admin" | "invalid" | "not_found" | "unavailable";

export type SouqAdminWriteResult =
  | { ok: true; changed: boolean; sellerId: string; storeId: string }
  | { ok: false; error: SouqAdminWriteError };

class Refuse extends Error {
  constructor(readonly code: SouqAdminWriteError) {
    super(code);
  }
}

/** Hide: an admin row, replacing a seller row for the same product. */
export function souqAdminHideProductSql(input: { sellerId: string; storeId: string; productId: string }): SQL {
  return sql`INSERT INTO souq_product_exclusions (seller_id, store_id, product_id, hidden_by)
    VALUES (${input.sellerId}, ${input.storeId}, ${input.productId}, 'admin')
    ON CONFLICT (store_id, product_id) DO UPDATE SET hidden_by = 'admin', created_at = now()
      WHERE souq_product_exclusions.hidden_by <> 'admin'
    RETURNING product_id`;
}

/** Unhide: deletes the admin row only (a seller row is never touched here). */
export function souqAdminUnhideProductSql(input: { storeId: string; productId: string }): SQL {
  return sql`DELETE FROM souq_product_exclusions
    WHERE store_id = ${input.storeId} AND product_id = ${input.productId} AND hidden_by = 'admin'
    RETURNING product_id`;
}

async function run(hidden: boolean, work: (tx: Queryable) => Promise<SouqAdminWriteResult>): Promise<SouqAdminWriteResult> {
  try {
    const result = await db.transaction((tx) => work(tx));
    // Hiding works at once (the catalog checks hides live); showing again needs the list written.
    if (!hidden && result.ok && result.changed) await refreshSouqListingAfterShow();
    return result;
  } catch (error) {
    if (error instanceof Refuse) return { ok: false, error: error.code };
    if (error instanceof AdminActorError) return { ok: false, error: "not_admin" };
    throw error;
  }
}

/** Hides or unhides one product from Souq as Tallaby. */
export async function setSouqProductHiddenByAdmin(input: {
  actorId: string;
  productId: string;
  hidden: boolean;
  reason?: string | null;
}): Promise<SouqAdminWriteResult> {
  if (typeof input.productId !== "string" || !UUID_RE.test(input.productId) || typeof input.hidden !== "boolean") {
    return { ok: false, error: "invalid" };
  }
  return run(input.hidden, async (tx) => {
    await assertAdminActor(tx, input.actorId);
    const tables = await exclusionTables(tx);
    if (!tables.products) throw new Refuse("unavailable");
    const [product] = await rows(tx, souqAdminProductSql({ productId: input.productId, productTable: true }));
    if (!product || typeof product.store_id !== "string") throw new Refuse("not_found");
    const ref = { sellerId: String(product.seller_id), storeId: product.store_id, productId: input.productId };
    const before = product.hidden_by === "seller" || product.hidden_by === "admin" ? product.hidden_by : null;

    const changed = input.hidden
      ? (await rows(tx, souqAdminHideProductSql(ref))).length > 0
      : (await rows(tx, souqAdminUnhideProductSql(ref))).length > 0;
    if (changed) {
      await writeAdminAudit(tx, {
        actorId: input.actorId,
        sellerId: ref.sellerId,
        storeId: ref.storeId,
        targetType: "product",
        targetId: ref.productId,
        action: input.hidden ? "souq_hide_product" : "souq_unhide_product",
        before: { souqHiddenBy: before },
        after: { souqHiddenBy: input.hidden ? "admin" : null },
        reason: reasonOrDefault(input.reason),
      });
    }
    return { ok: true, changed, sellerId: ref.sellerId, storeId: ref.storeId };
  });
}

/** Trimmed reason, null when empty; undefined when too long. */
export function souqStoreReason(value: unknown): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > SOUQ_STORE_REASON_MAX ? undefined : trimmed;
}

/** Hides or unhides a whole store from Souq. Hiding an already hidden store updates its reason. */
export async function setSouqStoreHiddenByAdmin(input: {
  actorId: string;
  storeId: string;
  hidden: boolean;
  reason?: string | null;
}): Promise<SouqAdminWriteResult> {
  const reason = souqStoreReason(input.reason);
  if (typeof input.storeId !== "string" || !UUID_RE.test(input.storeId) || typeof input.hidden !== "boolean" || reason === undefined) {
    return { ok: false, error: "invalid" };
  }
  return run(input.hidden, async (tx) => {
    await assertAdminActor(tx, input.actorId);
    const tables = await exclusionTables(tx);
    if (!tables.stores) throw new Refuse("unavailable");
    const [store] = await rows(tx, sql`SELECT id, seller_id FROM stores WHERE id = ${input.storeId} AND deleted_at IS NULL`);
    if (!store) throw new Refuse("not_found");
    const sellerId = String(store.seller_id);
    const [current] = await rows(tx, sql`SELECT reason FROM souq_store_exclusions WHERE store_id = ${input.storeId} FOR UPDATE`);
    const before = current ? { souqHidden: true, reason: (current.reason as string | null) ?? null } : { souqHidden: false };

    let changed = false;
    if (input.hidden) {
      const written = await rows(
        tx,
        sql`INSERT INTO souq_store_exclusions (store_id, hidden_by, reason, created_by)
          VALUES (${input.storeId}, 'admin', ${reason}, ${input.actorId})
          ON CONFLICT (store_id) DO UPDATE SET reason = EXCLUDED.reason
            WHERE souq_store_exclusions.reason IS DISTINCT FROM EXCLUDED.reason
          RETURNING store_id`,
      );
      changed = written.length > 0;
    } else {
      changed = (await rows(tx, sql`DELETE FROM souq_store_exclusions WHERE store_id = ${input.storeId} RETURNING store_id`)).length > 0;
    }
    if (changed) {
      await writeAdminAudit(tx, {
        actorId: input.actorId,
        sellerId,
        storeId: input.storeId,
        action: input.hidden ? "souq_hide_store" : "souq_unhide_store",
        before,
        after: input.hidden ? { souqHidden: true, reason } : { souqHidden: false },
        reason: reasonOrDefault(reason),
      });
    }
    return { ok: true, changed, sellerId, storeId: input.storeId };
  });
}
