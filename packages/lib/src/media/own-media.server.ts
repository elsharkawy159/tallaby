import { and, db, eq, inArray, isNull, mediaAssets, or } from "@workspace/db";
import { MEDIA_BUCKET, checkMediaPath, mediaPublicUrl } from "./media.lib";

/**
 * The store's own media (CLAUDE.md rule 5): a `store-media` path in the
 * session seller's folder, this store's or shared, that has a `media_assets`
 * row of the same seller, bucket and store (this one or null). Server only:
 * never trust a client path without it. Another seller's or another store's
 * path is refused before any query.
 */

export type OwnMediaRow = {
  path: string;
  url: string;
  mimeType: string;
  filename: string;
  altText: unknown;
};

const supabaseUrl = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

/** The seller's recorded rows among these paths (deduplicated, at most `limit` paths checked). */
export async function ownMediaAssets(sellerId: string, storeId: string, paths: readonly string[], limit = 50): Promise<OwnMediaRow[]> {
  const own = [...new Set(paths)].filter((path) => checkMediaPath(path, sellerId, storeId) === null).slice(0, limit);
  if (!own.length) return [];
  const rows = await db
    .select({ storagePath: mediaAssets.storagePath, filename: mediaAssets.filename, mimeType: mediaAssets.mimeType, altText: mediaAssets.altText })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.sellerId, sellerId),
        eq(mediaAssets.bucket, MEDIA_BUCKET),
        inArray(mediaAssets.storagePath, own),
        or(eq(mediaAssets.storeId, storeId), isNull(mediaAssets.storeId)),
      ),
    );
  const base = supabaseUrl();
  return rows.map((row) => ({
    path: row.storagePath,
    url: mediaPublicUrl(base, row.storagePath),
    mimeType: row.mimeType ?? "",
    filename: row.filename,
    altText: row.altText,
  }));
}

/** One path of the store's own media, or null (not the seller's, not this store's, or not recorded). */
export async function ownMediaAsset(
  sellerId: string,
  storeId: string,
  path: string,
): Promise<{ path: string; url: string; mimeType: string; filename: string } | null> {
  if (typeof path !== "string" || checkMediaPath(path, sellerId, storeId) !== null) return null;
  const [row] = await ownMediaAssets(sellerId, storeId, [path], 1);
  return row && row.path === path ? { path: row.path, url: row.url, mimeType: row.mimeType, filename: row.filename } : null;
}
