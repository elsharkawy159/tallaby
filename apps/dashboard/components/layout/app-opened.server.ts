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

/**
 * "Skip" on the home's "Get the app" card (F-141, owner 2026-12-12): sets
 * `sellers.seller_metrics.appStepSkippedAt` once for the session seller (no ids
 * from the client), so the card is gone on every device and the next step
 * leads. Skipping twice is a no-op.
 */
export async function skipAppStep(): Promise<{ success: boolean }> {
  try {
    const { sellerId } = await requireSeller();
    await db.execute(sql`
      UPDATE sellers
         SET seller_metrics = coalesce(seller_metrics, '{}'::jsonb)
               || jsonb_build_object('appStepSkippedAt', to_jsonb(now()))
       WHERE id = ${sellerId}
         AND (seller_metrics -> 'appStepSkippedAt') IS NULL
    `);
  } catch (error) {
    if (error instanceof AccessError) return { success: false };
    throw error;
  }
  revalidateDashboardPath("/");
  return { success: true };
}
