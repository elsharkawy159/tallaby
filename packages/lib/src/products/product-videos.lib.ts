/**
 * Product videos (0203, ROADMAP.md F-128): MP4 files in the seller's folder of
 * the public `products` bucket, kept in `products.videos` and shown after the
 * photos. `products.images` stays photos only. Pure, so the dashboard uploader,
 * its server action, the store page and the product feeds share one rule.
 */

export const PRODUCT_VIDEOS_MAX = 2;
/** The bucket's own limit too (0203). */
export const PRODUCT_VIDEO_MAX_MB = 50;

/** True for a video file the uploader should handle as one (an iPhone .mov too, so it gets a clear refusal). */
export const isVideoFile = (file: { name: string; type: string }) =>
  file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(file.name);

export type ProductVideoProblem = "type" | "size";

export function productVideoProblem(file: { name: string; type: string; size: number }): ProductVideoProblem | null {
  if (!/\.mp4$/i.test(file.name) || (file.type !== "" && file.type !== "video/mp4")) return "type";
  return file.size <= 0 || file.size > PRODUCT_VIDEO_MAX_MB * 1024 * 1024 ? "size" : null;
}

/** A path the dashboard signed for this seller: `<sellerId>/<YYYY-MM-DD>/<file>.mp4`. */
export function isOwnProductVideoPath(sellerId: string, path: string): boolean {
  const [folder, day, file, ...rest] = path.split("/");
  return rest.length === 0 && folder === sellerId.toLowerCase() && /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && /^[\w-]+\.mp4$/i.test(file ?? "");
}

/** `products.videos` as a list of paths; anything else in the column is dropped. */
export function parseProductVideos(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((path): path is string => typeof path === "string" && path.trim() !== "").slice(0, PRODUCT_VIDEOS_MAX) : [];
}
