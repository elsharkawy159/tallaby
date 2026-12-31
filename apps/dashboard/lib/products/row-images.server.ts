import { randomUUID } from "node:crypto";
import type { getServiceClient } from "@workspace/db/supabase/service";
import { fetchPublicImage } from "@workspace/lib/agents/server";
import { shrinkStoredPhoto } from "@/lib/images/shrink-photo.server";

/** The photo links of an imported file, copied into the store's own photos. Used by both product imports. */

const IMAGES_BUDGET_MS = 12_000;
const IMAGE_TIMEOUT_MS = 6_000;
const IMAGES_AT_ONCE = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const todayFolder = () => new Date().toISOString().slice(0, 10);

// The products bucket has no write policies (0153): the service role, after the seller check.
type SessionStorage = ReturnType<typeof getServiceClient>;

/**
 * The photo links of every row, stored the way the dashboard's image import
 * stores them. A link passes the MCP tools' SSRF guard first: https only, no
 * private addresses, each redirect checked, and the bytes must really be a JPEG,
 * PNG or WebP. A photo that fails never fails its product; it is noted instead.
 */
export async function importRowImages(storage: SessionStorage, rows: readonly { row: number; images: readonly string[] }[], budgetMs = IMAGES_BUDGET_MS): Promise<Map<number, { paths: string[]; failed: boolean }>> {
  const deadline = Date.now() + budgetMs;
  const jobs = rows.flatMap((row) => row.images.map((url, index) => ({ row: row.row, url, index })));
  const stored = new Map<number, { path: string; index: number }[]>();
  const failed = new Set<number>();

  const runJob = async (job: (typeof jobs)[number]) => {
    if (Date.now() > deadline) {
      failed.add(job.row);
      return;
    }
    try {
      const original = await fetchPublicImage(job.url, { maxBytes: MAX_IMAGE_BYTES, timeoutMs: IMAGE_TIMEOUT_MS });
      const image = await shrinkStoredPhoto({ ...original, bytes: original.bytes as Uint8Array<ArrayBuffer> }, "catalog");
      const path = `${todayFolder()}/${randomUUID()}.${image.ext}`;
      const { data, error } = await storage.storage
        .from("products")
        .upload(path, image.bytes, { contentType: image.mime, cacheControl: "31536000", upsert: false });
      if (error || !data?.path) {
        failed.add(job.row);
        return;
      }
      stored.set(job.row, [...(stored.get(job.row) ?? []), { path: data.path, index: job.index }]);
    } catch {
      failed.add(job.row);
    }
  };

  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(IMAGES_AT_ONCE, jobs.length) }, async () => {
      while (next < jobs.length) await runJob(jobs[next++]!);
    }),
  );

  return new Map(
    rows.map((row) => [
      row.row,
      {
        // In the order the seller listed them: the first one is the main photo.
        paths: (stored.get(row.row) ?? []).sort((a, b) => a.index - b.index).map((image) => image.path),
        failed: failed.has(row.row),
      },
    ]),
  );
}

/** Nothing points at a photo whose product was not saved. */
export async function removeImages(storage: SessionStorage, paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  await storage.storage
    .from("products")
    .remove([...paths])
    .catch(() => {});
}
