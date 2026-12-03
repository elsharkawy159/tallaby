"use client";

import { shrinkPhoto } from "@workspace/lib/images/client";
import { createClient } from "@/supabase/client";
import { generateImageName } from "@/lib/utils";
import { createAdminImageUploadUrl } from "./admin-image-upload.server";

export type AdminImageBucket = "products" | "brands" | "categories";

/** The smaller copy of an Admin image, to check and upload. */
export const shrinkAdminImage = (bucket: AdminImageBucket, file: File) => shrinkPhoto(file, bucket === "brands" ? "logo" : "catalog");

/**
 * Uploads one Admin image (product, brand or category) through a signed
 * upload URL from the server (the buckets refuse direct writes, 0153).
 * Pass the file `shrinkAdminImage` returned. Resolves to the stored path; throws on failure.
 */
export async function uploadAdminImage(bucket: AdminImageBucket, file: File): Promise<string> {
  const fileName = generateImageName(file).split("/").pop() ?? "";
  const signed = await createAdminImageUploadUrl(bucket, fileName);
  if (!signed.success) throw new Error(`upload not signed: ${signed.error}`);
  const { data, error } = await createClient()
    .storage.from(bucket)
    .uploadToSignedUrl(signed.path, signed.token, file, { cacheControl: "31536000", contentType: file.type || undefined });
  if (error) throw error;
  return data.path;
}
