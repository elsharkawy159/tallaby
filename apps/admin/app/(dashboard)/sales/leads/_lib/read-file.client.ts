"use client";

import { IMPORT_MAX_BYTES } from "@workspace/lib/sales/leads";
import type { ReadFile } from "./read-sheet.lib";

/** Reads a file in a worker of its own, which ends with it. */
export async function readFile(file: File): Promise<ReadFile> {
  if (file.size > IMPORT_MAX_BYTES) return { ok: false, error: "too_big" };
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { ok: false, error: "unreadable" };
  }
  // Not `type: "module"`: the production build's worker file starts with `importScripts`, which a module can't run.
  const worker = new Worker(new URL("./read-file.worker.ts", import.meta.url));
  try {
    return await new Promise<ReadFile>((resolve) => {
      worker.onmessage = ({ data }: MessageEvent<ReadFile>) => resolve(data);
      worker.onerror = () => resolve({ ok: false, error: "unreadable" });
      worker.postMessage({ name: file.name, bytes }, [bytes]);
    });
  } finally {
    worker.terminate();
  }
}
