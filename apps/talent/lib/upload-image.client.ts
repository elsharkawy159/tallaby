"use client";

import { FREELANCER_BUCKET, freelancerImageProblem } from "@workspace/lib/freelancers";
import type { PhotoKind } from "@workspace/lib/images";
import { shrinkPhoto } from "@workspace/lib/images/client";
import { signImage } from "@/actions/images";
import type { UploadProblem } from "./uploads.lib";

/** Makes the picture smaller, asks the server for an address in the freelancer's own folder and sends it there. */
export async function uploadImage(file: File, kind: PhotoKind, onProgress: (ratio: number) => void): Promise<{ path: string } | { problem: UploadProblem }> {
  const photo = await shrinkPhoto(file, kind);
  const problem = freelancerImageProblem(photo);
  if (problem) return { problem };
  try {
    const signed = await signImage({ type: photo.type, size: photo.size });
    if (signed.error) return { problem: signed.error };
    await put(FREELANCER_BUCKET, signed.path, signed.token, photo, onProgress);
    return { path: signed.path };
  } catch {
    return { problem: "upload_failed" };
  }
}

/** The request of supabase-js `uploadToSignedUrl`, with XHR because fetch can't report progress. The anon key is public. */
export function put(bucket: string, path: string, token: string, file: File, onProgress: (ratio: number) => void): Promise<void> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const body = new FormData();
  // A stored picture never changes: a new one gets a new name.
  body.append("cacheControl", "31536000");
  body.append("", file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/upload/sign/${bucket}/${path}?token=${encodeURIComponent(token)}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("authorization", `Bearer ${key}`);
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload"));
    xhr.send(body);
  });
}
