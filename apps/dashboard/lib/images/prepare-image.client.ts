"use client";

import { PHOTO_QUALITY, PHOTO_RULES } from "@workspace/lib/images";
import { encodeJpeg, shrinkPhoto } from "@workspace/lib/images/client";
import { validateImage } from "@/lib/utils";
import { classifyImageFile, keptFileName, replaceExtension } from "./image-format.lib";

/** A JPEG copy whose longest side is at most `maxSide` (white behind transparency). Throws when the browser can't decode it. */
export async function toJpeg (file: Blob, maxSide: number, quality = 0.85): Promise<Blob> {
  return (await encodeJpeg(file, { maxSide, qualities: [quality] }))!;
}

/** The photo as a JPEG `File` named `<base>.jpg`, at the size a product photo is stored. Throws `imageUnreadable` when the browser can't decode it. */
export async function convertToJpegFile (file: File): Promise<File> {
  try {
    const jpeg = await toJpeg(file, PHOTO_RULES.catalog.maxSide, PHOTO_QUALITY / 100);
    return new File([jpeg], replaceExtension(file.name, "jpg"), { type: "image/jpeg" });
  } catch {
    throw new Error("imageUnreadable");
  }
}

/**
 * Checks a product photo and returns the file to upload: JPEG, PNG and WebP made
 * smaller (`shrinkPhoto`), GIF and AVIF as they are, anything else the browser
 * can decode (HEIC on Safari, BMP, TIFF…) as a JPEG. The size limit is checked on
 * the result, so a large phone photo is taken. Rejects with an Error whose
 * message is a "toast" key: `imageFormatInvalid`, `imageTooLarge` or
 * `imageUnreadable`.
 */
export async function prepareImageForUpload (file: File): Promise<File> {
  const decision = classifyImageFile(file);
  if (decision.kind === "reject") throw new Error("imageFormatInvalid");
  let upload: File;
  if (decision.kind === "convert") {
    upload = await convertToJpegFile(file);
  } else {
    const name = keptFileName(file.name, decision.type);
    const kept = name === file.name && file.type === decision.type ? file : new File([file], name, { type: decision.type });
    upload = await shrinkPhoto(kept, "catalog");
  }
  await validateImage(upload);
  return upload;
}
