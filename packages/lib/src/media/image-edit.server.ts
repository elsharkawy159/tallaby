import { getServiceClient } from "@workspace/db/supabase/service";
import { z } from "zod";
import { PHOTO_QUALITY } from "../images/shrink.lib";
import { MAX_INPUT_PIXELS, SHARP_TIMEOUT_SECONDS, withSharpSlot } from "../images/sharp-limits.server";
import { MEDIA_BUCKET, MEDIA_MAX_BYTES, buildMediaPath, mediaPublicUrl } from "./media.lib";
import { ownMediaAsset } from "./own-media.server";
import { deleteMediaAsset, recordMediaAsset } from "./server";

/**
 * Brand image edits done by code, never by AI (F-142k): crop to a ratio,
 * resize, trim a plain border and make a favicon set, from a photo of the
 * store's own media library. Each edit writes NEW media files (recorded with
 * `recordMediaAsset`); the original stays. Same input limits as
 * `shrinkStoredPhoto` (64 MP, 20 s, two at a time per server). Outputs are
 * WebP, except PNG for favicons. SVG logos never reach here (the media
 * library holds raster images only); they go through `sanitizeLogoSvg`.
 */

export const CROP_RATIOS = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "16:9": 16 / 9, "21:9": 21 / 9, "3:1": 3 } as const;
export type CropRatio = keyof typeof CROP_RATIOS;
export const FAVICON_SIZES = [32, 180, 512] as const;
export const MAX_IMAGE_EDIT_OPS = 4;
export const RESIZE_MIN_SIDE = 64;
export const RESIZE_MAX_SIDE = 4096;
/** No edited photo is stored larger than this on its longest side. */
const MAX_OUTPUT_SIDE = RESIZE_MAX_SIDE;

export type ImageEditOp =
  | { kind: "crop"; ratio: CropRatio; focus?: { x: number; y: number } }
  | { kind: "resize"; maxSide: number }
  | { kind: "trim" }
  | { kind: "favicon" };

const unit = z.number().finite().min(0).max(1);

export const imageEditOpSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("crop"),
    ratio: z.enum(Object.keys(CROP_RATIOS) as [CropRatio, ...CropRatio[]]),
    focus: z.object({ x: unit, y: unit }).strict().optional(),
  }).strict(),
  z.object({ kind: z.literal("resize"), maxSide: z.number().int().min(RESIZE_MIN_SIDE).max(RESIZE_MAX_SIDE) }).strict(),
  z.object({ kind: z.literal("trim") }).strict(),
  z.object({ kind: z.literal("favicon") }).strict(),
]);

/** 1–4 ops in order; a favicon set, when asked, is the last op and appears once. */
export const imageEditOpsSchema = z
  .array(imageEditOpSchema)
  .min(1)
  .max(MAX_IMAGE_EDIT_OPS)
  .refine((ops) => ops.every((op, index) => op.kind !== "favicon" || index === ops.length - 1), { message: "favicon_last" });

export type ImageEditError = "not_found" | "too_large" | "unsupported" | "failed";

export type EditedImage = {
  bytes: Uint8Array;
  mime: "image/webp" | "image/png";
  width: number;
  height: number;
  /** "edited", or "favicon-32" … for a favicon set. */
  label: string;
};

type Raw = { data: Buffer; info: { width: number; height: number; channels: 1 | 2 | 3 | 4 } };

/** The crop box for a ratio, as large as fits, centred on `focus` (0..1, default the centre) and kept inside. */
export function cropBox(
  width: number,
  height: number,
  ratio: CropRatio,
  focus: { x: number; y: number } = { x: 0.5, y: 0.5 },
): { left: number; top: number; width: number; height: number } {
  const target = CROP_RATIOS[ratio];
  let w = width;
  let h = height;
  if (width / height > target) w = Math.max(1, Math.min(width, Math.round(height * target)));
  else h = Math.max(1, Math.min(height, Math.round(width / target)));
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  return {
    left: clamp(Math.round(focus.x * width - w / 2), width - w),
    top: clamp(Math.round(focus.y * height - h / 2), height - h),
    width: w,
    height: h,
  };
}

class EditFailure extends Error {
  constructor(readonly code: ImageEditError) {
    super(code);
  }
}

const isPixelLimit = (error: unknown) => error instanceof Error && /pixel limit/i.test(error.message);

/**
 * The edited files for some image bytes (pure: no storage, no database). Runs
 * in a shared sharp slot. Animated images are `unsupported`; an image over the
 * pixel limit is `too_large`; ops that don't parse are `unsupported`.
 */
export async function applyImageEdits(
  input: Uint8Array,
  ops: readonly ImageEditOp[],
): Promise<{ ok: true; images: EditedImage[] } | { ok: false; error: ImageEditError }> {
  const parsed = imageEditOpsSchema.safeParse(ops);
  if (!parsed.success) return { ok: false, error: "unsupported" };
  try {
    return { ok: true, images: await withSharpSlot(() => runEdits(input, parsed.data)) };
  } catch (error) {
    if (error instanceof EditFailure) return { ok: false, error: error.code };
    if (isPixelLimit(error)) return { ok: false, error: "too_large" };
    console.warn("[image-edit] failed:", error instanceof Error ? error.message : "failed");
    return { ok: false, error: "failed" };
  }
}

async function runEdits(input: Uint8Array, ops: readonly ImageEditOp[]): Promise<EditedImage[]> {
  // Loaded here, so a host without the native library still loads this module.
  const { default: sharp } = await import("sharp");
  const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });

  let meta;
  try {
    meta = await open().metadata();
  } catch (error) {
    if (isPixelLimit(error)) throw new EditFailure("too_large");
    throw new EditFailure("unsupported");
  }
  if (!meta.width || !meta.height) throw new EditFailure("unsupported");
  if (meta.width * meta.height > MAX_INPUT_PIXELS) throw new EditFailure("too_large");
  if ((meta.pages ?? 1) > 1) throw new EditFailure("unsupported");
  if (meta.format === "svg") throw new EditFailure("unsupported");

  const toRaw = async (pipeline: import("sharp").Sharp): Promise<Raw> => {
    const { data, info } = await pipeline.timeout({ seconds: SHARP_TIMEOUT_SECONDS }).raw().toBuffer({ resolveWithObject: true });
    return { data, info: { width: info.width, height: info.height, channels: info.channels } };
  };
  const fromRaw = (raw: Raw) =>
    sharp(raw.data, { raw: { width: raw.info.width, height: raw.info.height, channels: raw.info.channels } }).timeout({
      seconds: SHARP_TIMEOUT_SECONDS,
    });

  // Upright by its EXIF orientation, in sRGB, as raw pixels: no metadata reaches the new file.
  let current = await toRaw(open().rotate().toColourspace("srgb"));

  for (const op of ops) {
    if (op.kind === "crop") {
      const box = cropBox(current.info.width, current.info.height, op.ratio, op.focus);
      current = await toRaw(fromRaw(current).extract(box));
    } else if (op.kind === "resize") {
      current = await toRaw(fromRaw(current).resize({ width: op.maxSide, height: op.maxSide, fit: "inside", withoutEnlargement: true }));
    } else if (op.kind === "trim") {
      try {
        current = await toRaw(fromRaw(current).trim({ threshold: 10 }));
      } catch (error) {
        // A plain image has nothing to trim: keep it as it is.
        if (!(error instanceof Error) || !/trim/i.test(error.message)) throw error;
      }
    } else {
      const images: EditedImage[] = [];
      for (const size of FAVICON_SIZES) {
        const bytes = await fromRaw(current)
          .resize({ width: size, height: size, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png({ compressionLevel: 9 })
          .toBuffer();
        images.push({ bytes: new Uint8Array(bytes), mime: "image/png", width: size, height: size, label: `favicon-${size}` });
      }
      return images;
    }
  }

  let pipeline = fromRaw(current);
  if (Math.max(current.info.width, current.info.height) > MAX_OUTPUT_SIDE) {
    pipeline = pipeline.resize({ width: MAX_OUTPUT_SIDE, height: MAX_OUTPUT_SIDE, fit: "inside" });
  }
  const { data, info } = await pipeline.webp({ quality: PHOTO_QUALITY }).toBuffer({ resolveWithObject: true });
  return [{ bytes: new Uint8Array(data), mime: "image/webp", width: info.width, height: info.height, label: "edited" }];
}

const supabaseUrl = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

/** "logo.final.png" → "logo.final", capped so the new filename stays short. */
const stem = (filename: string) => (filename.replace(/\.[A-Za-z0-9]{1,5}$/, "").trim() || "image").slice(0, 120);

export type EditStoreImageResult =
  | { ok: true; outputs: { path: string; url: string; width: number; height: number }[] }
  | { ok: false; error: ImageEditError };

/**
 * Edits one photo of the store's own media library (`mediaPath`, checked with
 * `ownMediaAsset` before anything is read) and stores the results as new
 * media of this store. Another seller's or store's path, or one not recorded,
 * is `not_found`. Nothing is written when an edit fails, and a partly written
 * set is removed again. Never throws for an expected failure.
 */
export async function editStoreImage(
  sellerId: string,
  storeId: string,
  mediaPath: string,
  ops: ImageEditOp[],
): Promise<EditStoreImageResult> {
  if (!imageEditOpsSchema.safeParse(ops).success) return { ok: false, error: "unsupported" };
  const asset = await ownMediaAsset(sellerId, storeId, mediaPath);
  if (!asset) return { ok: false, error: "not_found" };
  if (!asset.mimeType.startsWith("image/") || asset.mimeType === "image/svg+xml") return { ok: false, error: "unsupported" };

  const storage = getServiceClient().storage.from(MEDIA_BUCKET);
  let input: Uint8Array;
  try {
    const { data, error } = await storage.download(asset.path);
    if (error || !data) return { ok: false, error: "not_found" };
    if (data.size > MEDIA_MAX_BYTES) return { ok: false, error: "too_large" };
    input = new Uint8Array(await data.arrayBuffer());
  } catch {
    return { ok: false, error: "failed" };
  }
  if (input.byteLength > MEDIA_MAX_BYTES) return { ok: false, error: "too_large" };

  const edited = await applyImageEdits(input, ops);
  if (!edited.ok) return edited;

  /** Uploaded objects not recorded yet, and recorded rows: both are removed again when a later file fails. */
  const written: string[] = [];
  const recordedIds: string[] = [];
  const removeObject = async (_bucket: string, path: string) => {
    const { error } = await storage.remove([path]);
    if (error) throw new Error(error.message);
  };
  const undo = async () => {
    for (const id of recordedIds) {
      try {
        await deleteMediaAsset(sellerId, storeId, id, removeObject);
      } catch {
        // Best effort: the row and file stay in the library, where the seller can delete them.
      }
    }
    if (written.length) {
      try {
        await storage.remove(written);
      } catch {
        // Best effort, as above.
      }
    }
  };
  const base = stem(asset.filename);
  const outputs: { path: string; url: string; width: number; height: number }[] = [];
  try {
    for (const image of edited.images) {
      if (image.bytes.byteLength > MEDIA_MAX_BYTES) {
        await undo();
        return { ok: false, error: "too_large" };
      }
      const path = buildMediaPath(sellerId, storeId, image.mime);
      const { error: uploadError } = await storage.upload(path, image.bytes, { contentType: image.mime, cacheControl: "31536000", upsert: false });
      if (uploadError) throw new Error(`storage upload failed: ${uploadError.message}`);
      written.push(path);
      const recorded = await recordMediaAsset(sellerId, storeId, {
        storagePath: path,
        filename: `${base}-${image.label}.${image.mime === "image/png" ? "png" : "webp"}`,
        width: image.width,
        height: image.height,
      });
      if (!recorded.success) {
        await undo();
        return { ok: false, error: recorded.error === "too_large" ? "too_large" : "failed" };
      }
      written.pop();
      recordedIds.push(recorded.data.id);
      outputs.push({ path, url: mediaPublicUrl(supabaseUrl(), path), width: image.width, height: image.height });
    }
  } catch (error) {
    console.warn("[image-edit] store failed:", error instanceof Error ? error.message : "failed");
    await undo();
    return { ok: false, error: "failed" };
  }
  return { ok: true, outputs };
}
