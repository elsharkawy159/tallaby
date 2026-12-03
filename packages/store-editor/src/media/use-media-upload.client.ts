"use client";

import { useCallback, useState } from "react";
import { shrinkPhoto } from "@workspace/lib/images/client";
import { MEDIA_MAX_BYTES, isMediaMimeType } from "@workspace/lib/media";
import { useEditorAdapter } from "../adapter.client";
import type { MediaAssetView, MediaErrorKey } from "./media.dto";

export type UploadItem = {
  key: string;
  name: string;
  status: "uploading" | "done" | "failed";
  error?: MediaErrorKey | "uploadFailed";
};

const CONCURRENCY = 3;

/** Natural size of an image file, or nulls when the browser cannot decode it. */
async function imageSize(file: File): Promise<{ width: number | null; height: number | null }> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: null, height: null };
  }
}

/**
 * Uploads several images into the media library of one store: each photo is
 * made smaller, the host hands out the object paths, the browser uploads the bytes (the adapter's
 * uploadFile; the dashboard uses `store-media` with the seller's session),
 * then recordUpload checks and records each file. Calls `onUploaded` for every recorded file.
 */
export function useMediaUpload({ onUploaded }: { onUploaded: (asset: MediaAssetView) => void }) {
  const media = useEditorAdapter().media;
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const patch = (key: string, next: Partial<UploadItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...next } : item)));

  const upload = useCallback(
    async (files: File[], target: { shared: boolean; folderId: string | null }) => {
      const batch = files.slice(0, 20).map((file, index) => ({ file, key: `${Date.now()}-${index}-${file.name}` }));
      if (!batch.length) return;
      setItems((current) => [...batch.map(({ key, file }) => ({ key, name: file.name, status: "uploading" as const })), ...current].slice(0, 40));

      const images = batch.filter(({ file, key }) => {
        if (isMediaMimeType(file.type)) return true;
        patch(key, { status: "failed", error: "invalidType" });
        return false;
      });
      if (!images.length) return;

      setIsUploading(true);
      try {
        const shrunk = await Promise.all(images.map(async ({ file, key }) => ({ key, file: await shrinkPhoto(file, "photo") })));
        const valid = shrunk.filter(({ file, key }) => {
          if (file.size <= MEDIA_MAX_BYTES) return true;
          patch(key, { status: "failed", error: "tooLarge" });
          return false;
        });
        if (!valid.length) return;

        const paths = await media.createUploadPaths({ shared: target.shared, types: valid.map(({ file }) => file.type) });
        if (!paths.success) {
          for (const { key } of valid) patch(key, { status: "failed", error: paths.error });
          return;
        }
        const queue = valid.map((entry, index) => ({ ...entry, path: paths.data[index]! }));
        const worker = async () => {
          for (let next = queue.shift(); next; next = queue.shift()) {
            const { file, key, path } = next;
            try {
              await media.uploadFile(path, file);
            } catch (error) {
              console.error("Media upload failed:", error);
              patch(key, { status: "failed", error: "uploadFailed" });
              continue;
            }
            const { width, height } = await imageSize(file);
            const recorded = await media.recordUpload({
              storagePath: path,
              filename: file.name.slice(0, 200) || "image",
              width,
              height,
              folderId: target.folderId,
            });
            if (recorded.success) {
              patch(key, { status: "done" });
              onUploaded(recorded.data);
            } else {
              patch(key, { status: "failed", error: recorded.error });
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
      } finally {
        setIsUploading(false);
      }
    },
    [media, onUploaded],
  );

  const clearFinished = useCallback(() => setItems((current) => current.filter((item) => item.status === "uploading")), []);

  return { upload, items, isUploading, clearFinished };
}
