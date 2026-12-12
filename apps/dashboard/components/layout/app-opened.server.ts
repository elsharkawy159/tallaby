"use server";

import { db, sql } from "@workspace/db";
import { AccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";

/**
 * The session seller opened the dashboard inside the Android app (F-141): sets
 * `sellers.seller_metrics.appOpenedAt` once, so the home's "Get the app" card
 * goes away on every device. Takes no ids from the client (rule 5). One atomic
 * update that only writes while the key is missing, so a repeat is a no-op.
 */
export async function recordAppOpened(): Promise<{ changed: boolean }> {
  try {
    const { sellerId } = await requireSeller();
    const rows = await db.execute<{ id: string }>(sql`
      UPDATE sellers
         SET seller_metrics = coalesce(seller_metrics, '{}'::jsonb)
               || jsonb_build_object('appOpenedAt', to_jsonb(now()))
       WHERE id = ${sellerId}
         AND (seller_metrics -> 'appOpenedAt') IS NULL
      RETURNING id
    `);
    if (rows.length === 0) return { changed: false };
  } catch (error) {
    if (error instanceof AccessError) return { changed: false };
    throw error;
  }
  revalidateDashboardPath("/");
  return { changed: true };
}
