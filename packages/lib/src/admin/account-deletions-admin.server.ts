/**
 * Admin › Account deletions (0207, ROADMAP.md F-140c, F-156d): the sellers who
 * asked to delete their account. Read-only: the stores are already offline and
 * nothing here cancels or purges. Shows the name, email and stores only.
 */
import { db, sql } from "@workspace/db";
import type { Queryable } from "./guard.server";
import { ADMIN_LIST_PAGE_SIZE } from "./saas.lib";

export interface AdminAccountDeletionRow {
  id: string;
  sellerId: string;
  /** Null once the seller row is gone. */
  sellerName: string | null;
  email: string;
  requestedAt: string;
  purgeAfter: string;
  /** pending | cancelled | purged */
  status: string;
  /** Not deleted, oldest first, at most 3. */
  stores: { id: string; name: string }[];
}

/** Postgres' undefined_table, however the driver wraps it. */
function isMissingTable(error: unknown): boolean {
  for (let e = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "42P01") return true;
  }
  return false;
}

export type AccountDeletionView = "waiting" | "finished";

/** The waiting ones, the nearest due date on top; or the cancelled and deleted ones, newest first. Empty without 0207. */
export async function listAccountDeletionsForAdmin(
  page: number,
  view: AccountDeletionView = "waiting",
  q: Queryable = db,
): Promise<{ rows: AdminAccountDeletionRow[]; total: number }> {
  type Row = {
    id: string;
    seller_id: string;
    seller_name: string | null;
    email: string;
    requested_at: string;
    purge_after: string;
    status: string;
    stores: { id: string; name: string }[] | null;
    total: number;
  };
  let rows: Row[];
  try {
    rows = await q.execute<Row>(sql`
      SELECT d.id, d.seller_id, coalesce(nullif(s.display_name, ''), s.business_name) AS seller_name, d.email,
        d.requested_at, d.purge_after, d.status, count(*) OVER ()::int AS total,
        (SELECT json_agg(json_build_object('id', x.id, 'name', x.name))
          FROM (SELECT st.id, st.name FROM stores st
            WHERE st.seller_id = d.seller_id AND st.deleted_at IS NULL
            ORDER BY st.created_at LIMIT 3) x) AS stores
      FROM seller_account_deletions d
      LEFT JOIN sellers s ON s.id = d.seller_id
      WHERE ${view === "waiting" ? sql`d.status = 'pending'` : sql`d.status <> 'pending'`}
      ORDER BY ${view === "waiting" ? sql`d.purge_after ASC` : sql`d.requested_at DESC`}, d.id
      LIMIT ${ADMIN_LIST_PAGE_SIZE} OFFSET ${(page - 1) * ADMIN_LIST_PAGE_SIZE}
    `);
  } catch (error) {
    if (isMissingTable(error)) return { rows: [], total: 0 };
    throw error;
  }
  return {
    rows: rows.map((row) => ({
      id: row.id,
      sellerId: row.seller_id,
      sellerName: row.seller_name,
      email: row.email,
      requestedAt: new Date(row.requested_at).toISOString(),
      purgeAfter: new Date(row.purge_after).toISOString(),
      status: row.status,
      stores: row.stores ?? [],
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}
