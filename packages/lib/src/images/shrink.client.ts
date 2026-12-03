"use client";

import {
  encodingOrder,
  fitInside,
  hasTransparentPixel,
  isGoodEnough,
  isWorthStoring,
  needsShrinking,
  PHOTO_EXTENSIONS,
  PHOTO_QUALITY,
  PHOTO_RULES,
  replaceExtension,
  shrinkableType,
  type EncodedPhotoType,
  type PhotoKind,
} from "./shrink.lib";

/** Enough for the chunks in front of the pixels (EXIF, colour profile, animation flag). */
const HEADER_BYTES = 1024 * 1024;
/** Larger files are not decoded (the tab could run out of memory); the caller's size check refuses them. */
const MAX_INPUT_BYTES = 60 * 1024 * 1024;
/** Decoded photos are large (a 12 MP one is 48 MB), so a dropped batch is done two at a time. */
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

/** The decoded image, already upright (browsers apply the EXIF orientation to `<img>`). Throws when it can't be decoded. */
function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth && image.naturalHeight) resolve(image);
      else reject(new Error("image"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}

function draw(image: HTMLImageElement, maxSide: number, background?: string) {
  const canvas = document.createElement("canvas");
  const { width, height } = fitInside(image.naturalWidth, image.naturalHeight, maxSide);
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(image, 0, 0, width, height);
  return { canvas, context };
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** Safari keeps a canvas's memory until it is collected; an empty canvas holds none. */
function release(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * A JPEG copy whose longest side is at most `maxSide` (white behind
 * transparency), at the first of `qualities` (0–1) that fits `maxBytes`. Null
 * when none fits; throws when the browser can't decode the file.
 */
export async function encodeJpeg(
  file: Blob,
  { maxSide, qualities, maxBytes = Infinity }: { maxSide: number; qualities: readonly number[]; maxBytes?: number },
): Promise<Blob | null> {
  const { canvas } = draw(await loadImage(file), maxSide, "#fff");
  try {
    for (const quality of qualities) {
      const blob = await encode(canvas, "image/jpeg", quality);
      if (!blob) throw new Error("blob");
      if (blob.size <= maxBytes) return blob;
    }
    return null;
  } finally {
    release(canvas);
  }
}

async function shrink(file: File, kind: PhotoKind): Promise<File> {
  const type = shrinkableType(new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer()));
  if (!type) return file;
  const { maxSide } = PHOTO_RULES[kind];
  const image = await loadImage(file);
  if (!needsShrinking({ bytes: file.size, width: image.naturalWidth, height: image.naturalHeight }, maxSide)) return file;

  const { canvas, context } = draw(image, maxSide);
  try {
    const transparent = type !== "image/jpeg" && hasTransparentPixel(context.getImageData(0, 0, canvas.width, canvas.height).data, 4);
    const order = encodingOrder(kind, type, transparent);
    let best: Blob | null = null;
    for (const target of order) {
      const blob = await encode(canvas, target, PHOTO_QUALITY / 100);
      // A browser that can't write the format hands back a PNG (Safari and WebP).
      if (!blob || blob.type !== target) continue;
      if (!best || blob.size < best.size) best = blob;
      if (isGoodEnough(order, target, blob.size)) break;
    }
    if (!best || !isWorthStoring(file.size, best.size)) return file;
    const stored = best.type as EncodedPhotoType;
    return new File([best], replaceExtension(file.name, PHOTO_EXTENSIONS[stored]), { type: stored, lastModified: file.lastModified });
  } finally {
    release(canvas);
  }
}

/**
 * The file to upload for a public photo: smaller, upright, same proportions,
 * transparency kept, with a name and type that match its bytes. It is the same
 * `File` when there is nothing to gain, when the format is left alone (GIF,
 * SVG, ICO, AVIF, anything animated) or when anything fails. Never throws.
 *
 * Check the size limit on the result, so a large phone photo that fits after
 * shrinking is taken.
 */
export async function shrinkPhoto(file: File, kind: PhotoKind): Promise<File> {
  if (file.size > MAX_INPUT_BYTES) return file;
  try {
    return await withSlot(() => shrink(file, kind));
  } catch {
    return file;
  }
}
