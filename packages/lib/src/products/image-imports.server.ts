/**
 * How many photos an account's API keys and assistants may make Tallaby
 * download (F-17a, F-29f): per request, and per UTC day and seller, by count
 * and by bytes. The day's counters live in `seller_image_imports` (0198), so
 * every server and every key shares them. Server only, never cached.
 */
import { and, db, eq, sellerImageImports, sql } from "@workspace/db";

/** New photos in one product write; a product has up to 10, and its variants can have their own. */
export const IMAGE_IMPORTS_PER_REQUEST = 30;
export const IMAGE_IMPORTS_PER_DAY = 1000;
export const IMAGE_IMPORT_BYTES_PER_DAY = 1024 * 1024 * 1024;

/** Before 0198 there is nowhere to count: only the limit per request applies. */
async function allowedWithoutTable(count: () => Promise<boolean>): Promise<boolean> {
  try {
    return await count();
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    if ((e?.cause?.code ?? e?.code) === "42P01") return true;
    throw error;
  }
}

const dayOf = (now: Date) => now.toISOString().slice(0, 10);

/** Counts one photo before it is downloaded, so failed downloads count too. False: the day's limit is reached. */
export function reserveImageImport(sellerId: string, now = new Date()): Promise<boolean> {
  return allowedWithoutTable(async () => {
    const rows = await db
      .insert(sellerImageImports)
      .values({ sellerId, day: dayOf(now), images: 1 })
      .onConflictDoUpdate({
        target: [sellerImageImports.sellerId, sellerImageImports.day],
        set: { images: sql`${sellerImageImports.images} + 1` },
        setWhere: sql`${sellerImageImports.images} < ${IMAGE_IMPORTS_PER_DAY} AND ${sellerImageImports.bytes} < ${IMAGE_IMPORT_BYTES_PER_DAY}`,
      })
      .returning({ images: sellerImageImports.images });
    return rows.length > 0;
  });
}

/** Counts a downloaded photo's bytes before it is stored. False: it would go over the day's limit. */
export function countImageImportBytes(sellerId: string, bytes: number, now = new Date()): Promise<boolean> {
  return allowedWithoutTable(async () => {
    const rows = await db
      .update(sellerImageImports)
      .set({ bytes: sql`${sellerImageImports.bytes} + ${bytes}` })
      .where(
        and(
          eq(sellerImageImports.sellerId, sellerId),
          eq(sellerImageImports.day, dayOf(now)),
          sql`${sellerImageImports.bytes} + ${bytes} <= ${IMAGE_IMPORT_BYTES_PER_DAY}`,
        ),
      )
      .returning({ bytes: sellerImageImports.bytes });
    return rows.length > 0;
  });
}

/** Hourly housekeeping: counters older than a week. */
export async function purgeImageImportCounters(now = new Date()): Promise<void> {
  const cutoff = dayOf(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
  await allowedWithoutTable(async () => {
    await db.delete(sellerImageImports).where(sql`${sellerImageImports.day} < ${cutoff}::date`);
    return true;
  });
}
