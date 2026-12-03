"use client";

/**
 * Sends one file to a signed upload URL of a Storage bucket, with progress.
 * The same request `uploadToSignedUrl` makes (PUT, multipart, no overwrite),
 * done with XHR because fetch can't report upload progress. The anon key is public.
 */
export function putToSignedUrl(
  { bucket, path, token, file, cacheControl = "3600" }: { bucket: string; path: string; token: string; file: File; cacheControl?: string },
  onProgress: (ratio: number) => void,
): Promise<void> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const url = `${base}/storage/v1/object/upload/sign/${bucket}/${path}?token=${encodeURIComponent(token)}`;
  const body = new FormData();
  body.append("cacheControl", cacheControl);
  body.append("", file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("apikey", anon);
    xhr.setRequestHeader("authorization", `Bearer ${anon}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload failed: ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload failed"));
    xhr.send(body);
  });
}
