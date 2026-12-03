/**
 * Public photos are made smaller before they are stored (docs/egress-audit.md
 * §9): storefronts, link previews, emails and product feeds all read the stored
 * original. This file holds the rules, shared by the browser helper
 * (`shrink.client.ts`), the dashboard server (`shrink-photo.server.ts`, sharp)
 * and the one-off script for older files. Pure, no canvas and no sharp.
 *
 * Not for private proofs, digital products, AI attachments or files a customer
 * must send as they are.
 */

/**
 * - "photo": store media, blog photos, reviews. WebP.
 * - "catalog": product, category and banner images. JPEG or PNG: product feeds
 *   send the stored URL and Meta and TikTok catalogs take only JPEG and PNG, and
 *   a banner is also the store's share image (`og:image`, sent as stored).
 * - "logo": logos, browser icons, brand logos. JPEG or PNG: the store app icon
 *   (`/app-icon`) can't draw WebP, and order emails show the logo in Outlook.
 * - "avatar": a person's photo, small everywhere. WebP.
 */
export type PhotoKind = "photo" | "catalog" | "logo" | "avatar";

export const PHOTO_RULES: Record<PhotoKind, { maxSide: number; webp: boolean }> = {
  photo: { maxSide: 2000, webp: true },
  catalog: { maxSide: 2000, webp: false },
  logo: { maxSide: 1000, webp: false },
  avatar: { maxSide: 1000, webp: true },
};

/** JPEG and WebP quality, 0–100 (a canvas takes it as 0–1). */
export const PHOTO_QUALITY = 82;

/** A photo inside the size limit and under this is stored as it is: encoding it again only loses quality. */
export const PHOTO_SMALL_BYTES = 200 * 1024;

/** An opaque logo stays a PNG (clean edges) up to this size; a photo-like one over it becomes a JPEG. */
const OPAQUE_PNG_MAX_BYTES = 300 * 1024;

export type EncodedPhotoType = "image/jpeg" | "image/png" | "image/webp";

export const PHOTO_EXTENSIONS: Record<EncodedPhotoType, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const ascii = (bytes: Uint8Array, from: number, length: number) => String.fromCharCode(...bytes.subarray(from, from + length));

/** An `acTL` chunk before the first `IDAT` makes a PNG animated. */
function isAnimatedPng(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 8 <= bytes.length; at += 12 + view.getUint32(at)) {
    const chunk = ascii(bytes, at + 4, 4);
    if (chunk === "acTL") return true;
    if (chunk === "IDAT") return false;
  }
  return false;
}

/**
 * The format of a photo that may be encoded again, from its first bytes (the
 * name and the browser's type can be wrong). Null for everything left alone:
 * GIF, SVG, ICO, AVIF, HEIC, animated WebP or PNG, and anything unknown.
 */
export function shrinkableType(bytes: Uint8Array): EncodedPhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG") return isAnimatedPng(bytes) ? null : "image/png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    const animated = bytes.length > 20 && ascii(bytes, 12, 4) === "VP8X" && (bytes[20]! & 0x02) !== 0;
    return animated ? null : "image/webp";
  }
  return null;
}

/** The size to draw: the longest side at most `maxSide`, same proportions, never larger. */
export function fitInside(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** False for a photo that is already small enough in pixels and in bytes. */
export function needsShrinking(photo: { bytes: number; width: number; height: number }, maxSide: number): boolean {
  return Math.max(photo.width, photo.height) > maxSide || photo.bytes > PHOTO_SMALL_BYTES;
}

/** The formats to try, best first. Transparency never goes to JPEG. */
export function encodingOrder(kind: PhotoKind, type: EncodedPhotoType, transparent: boolean): EncodedPhotoType[] {
  const order: EncodedPhotoType[] = PHOTO_RULES[kind].webp ? ["image/webp"] : [];
  if (transparent) return [...order, "image/png"];
  if (kind === "logo" && type === "image/png") return [...order, "image/png", "image/jpeg"];
  return [...order, "image/jpeg"];
}

/** Whether a result stops the search (an opaque PNG only while it is small: JPEG comes next). */
export function isGoodEnough(order: readonly EncodedPhotoType[], type: EncodedPhotoType, bytes: number): boolean {
  return type !== "image/png" || order.at(-1) === "image/png" || bytes <= OPAQUE_PNG_MAX_BYTES;
}

/** A result is stored only when it is at least 10% smaller than the original. */
export function isWorthStoring(originalBytes: number, newBytes: number): boolean {
  return newBytes > 0 && newBytes <= originalBytes * 0.9;
}

/** True when any pixel of RGBA (or grey + alpha) data is see-through. */
export function hasTransparentPixel(data: Uint8Array | Uint8ClampedArray, channels: number): boolean {
  // 250, not 255: resizing can leave an opaque photo's edge a shade under.
  for (let i = channels - 1; i < data.length; i += channels) if (data[i]! < 250) return true;
  return false;
}

/** The lower-case extension of a file name, without the dot ("" when it has none). */
export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toLowerCase() : "";
}

/** `photo.heic` → `photo.jpg`; a name with no base becomes `photo.<ext>`. */
export function replaceExtension(name: string, extension: string): string {
  const base = fileExtension(name) ? name.slice(0, name.lastIndexOf(".")) : name;
  return `${base.trim() || "photo"}.${extension}`;
}
