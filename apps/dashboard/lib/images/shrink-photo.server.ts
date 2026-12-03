import {
  encodingOrder,
  hasTransparentPixel,
  isGoodEnough,
  isWorthStoring,
  needsShrinking,
  PHOTO_EXTENSIONS,
  PHOTO_QUALITY,
  PHOTO_RULES,
  shrinkableType,
  type EncodedPhotoType,
  type PhotoKind,
} from "@workspace/lib/images";

/** About 64 megapixels: a larger decoded image is never opened (decompression bombs). */
const MAX_INPUT_PIXELS = 64_000_000;
const TIMEOUT_SECONDS = 20;
/** Encoding is CPU and memory heavy and imports send many photos at once: two at a time for the whole server. */
const AT_ONCE = 2;

let running = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(run: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  else running += 1;
  try {
    return await run();
  } finally {
    // A waiting photo takes over this slot, so the count stays the same.
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

export type StoredPhoto = {
  bytes: Uint8Array<ArrayBuffer>;
  mime: EncodedPhotoType;
  ext: "jpg" | "png" | "webp";
  /** The stored size in pixels, when the photo was encoded again. */
  width?: number;
  height?: number;
};

async function shrink(original: Uint8Array, kind: PhotoKind, type: EncodedPhotoType, noWebp: boolean): Promise<StoredPhoto | null> {
  // Loaded here, so an image without the native library still stores the original.
  const { default: sharp } = await import("sharp");
  const { maxSide } = PHOTO_RULES[kind];
  const open = () => sharp(original, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });

  const { width = 0, height = 0 } = await open().metadata();
  const replaceWebp = noWebp && type === "image/webp";
  if (!replaceWebp && !needsShrinking({ bytes: original.byteLength, width, height }, maxSide)) return null;

  // Upright by its EXIF orientation, in sRGB, as raw pixels: no metadata reaches the stored file.
  const { data, info } = await open()
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .timeout({ seconds: TIMEOUT_SECONDS })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const transparent = (info.channels === 2 || info.channels === 4) && hasTransparentPixel(data, info.channels);
  const pixels = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).timeout({ seconds: TIMEOUT_SECONDS });
  const encode = (target: EncodedPhotoType): Promise<Buffer> => {
    if (target === "image/webp") return pixels().webp({ quality: PHOTO_QUALITY }).toBuffer();
    if (target === "image/png") return pixels().png({ compressionLevel: 9 }).toBuffer();
    return pixels().flatten({ background: "#ffffff" }).jpeg({ quality: PHOTO_QUALITY, progressive: true, mozjpeg: true }).toBuffer();
  };

  const order = encodingOrder(kind, type, transparent);
  let best: { mime: EncodedPhotoType; bytes: Buffer } | null = null;
  for (const mime of order) {
    const bytes = await encode(mime);
    if (!best || bytes.byteLength < best.bytes.byteLength) best = { mime, bytes };
    if (isGoodEnough(order, mime, bytes.byteLength)) break;
  }
  if (!best || (!replaceWebp && !isWorthStoring(original.byteLength, best.bytes.byteLength))) return null;
  return { bytes: new Uint8Array(best.bytes), mime: best.mime, ext: PHOTO_EXTENSIONS[best.mime], width: info.width, height: info.height };
}

/**
 * The photo to store for one our server downloaded or received, by the same
 * rules as the browser's `shrinkPhoto`. Name the stored file with the `ext` and
 * `mime` it returns: both can change. The original comes back when there is
 * nothing to gain, when it is animated, too large to open or broken, or when
 * anything fails. Never throws.
 *
 * `noWebp` turns a WebP into JPEG or PNG even when that is larger: store media is
 * WebP, and product feeds need JPEG or PNG when one becomes a product photo.
 */
export async function shrinkStoredPhoto(original: StoredPhoto, kind: PhotoKind, { noWebp = false }: { noWebp?: boolean } = {}): Promise<StoredPhoto> {
  const type = shrinkableType(original.bytes);
  if (!type) return original;
  try {
    return (await withSlot(() => shrink(original.bytes, kind, type, noWebp))) ?? original;
  } catch (error) {
    console.warn("[shrink-photo] stored as received:", error instanceof Error ? error.message : "failed");
    return original;
  }
}
