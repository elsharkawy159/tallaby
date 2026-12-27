"use client";

import { useReducer } from "react";
import type { PhotoKind } from "@workspace/lib/images";
import { uploadImage } from "./upload-image.client";
import { roomFor, savedUploads, storedPaths, uploadsReducer } from "./uploads.lib";

let picked = 0;

/** The pictures of one form field. The form owns it, so it knows the stored paths and when to wait. */
export function useUploads({ saved, max, kind }: { saved: string[]; max: number; kind: PhotoKind }) {
  const [state, dispatch] = useReducer(uploadsReducer, saved, savedUploads);

  const add = (files: File[]) => {
    const room = roomFor(state, max);
    // The browser frees the previews with the page: they only point at files on the person's device.
    const batch = files.slice(0, room).map((file) => ({ file, key: `new-${++picked}`, preview: URL.createObjectURL(file) }));
    if (batch.length > 0) dispatch({ type: "started", uploads: batch.map(({ key, preview }) => ({ key, preview })) });
    if (files.length > room) dispatch({ type: "refused", problem: "too_many" });
    for (const { file, key } of batch) {
      void uploadImage(file, kind, (progress) => dispatch({ type: "progress", key, progress })).then((result) =>
        dispatch("path" in result ? { type: "stored", key, path: result.path, single: max === 1 } : { type: "failed", key, problem: result.problem, name: file.name }),
      );
    }
  };

  return {
    uploads: state.uploads,
    problem: state.problem,
    max,
    paths: storedPaths(state),
    uploading: state.uploads.some((upload) => upload.path === null),
    add,
    remove: (key: string) => dispatch({ type: "removed", key }),
  };
}

export type Uploads = ReturnType<typeof useUploads>;
