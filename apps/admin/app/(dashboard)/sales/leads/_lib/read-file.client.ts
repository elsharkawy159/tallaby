"use client";

import { IMPORT_MAX_BYTES } from "@workspace/lib/sales/leads";
import type { ReadFile } from "./read-sheet.lib";

/** A small file can unpack to a very large one. */
const TIME_LIMIT = 30_000;

/** Reads a file in a worker of its own, which ends with it, or after the time limit. */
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
  let limit: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<ReadFile>((resolve) => {
      limit = setTimeout(() => resolve({ ok: false, error: "unreadable" }), TIME_LIMIT);
      worker.onmessage = ({ data }: MessageEvent<ReadFile>) => resolve(data);
      worker.onerror = () => resolve({ ok: false, error: "unreadable" });
      worker.postMessage({ name: file.name, bytes }, [bytes]);
    });
  } finally {
    clearTimeout(limit);
    worker.terminate();
  }
}
