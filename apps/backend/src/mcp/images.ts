import { randomUUID } from "node:crypto";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { fetchPublicImage, SafeFetchError } from "@workspace/lib/agents/server";
import type { ProductImageUploader } from "@workspace/lib/products/agent/server";
import { countImageImportBytes, IMAGE_IMPORTS_PER_REQUEST, reserveImageImport } from "@workspace/lib/products/image-imports/server";
import { knownError } from "./errors";

/**
 * What the sender can fix. Everything about reaching the address is one answer,
 * so a link can't be used to find out what listens where.
 */
const REASONS: Partial<Record<SafeFetchError["code"], string>> = {
  too_large: "is larger than 5 MB",
  bad_body: "is not a JPEG, PNG or WebP image",
};
const NOT_DOWNLOADED = "could not be downloaded; it must be a public https link";

const bucket = () => getServiceClient().storage.from("products");

/**
 * Runs a product write whose photos are links (REST and MCP). The uploader it
 * gets downloads each one (SSRF-guarded, bytes sniffed) and stores it in the
 * "products" bucket the way the dashboard's image import does
 * (`YYYY-MM-DD/<uuid>.<ext>`), within the limits of one request and of the
 * seller's day. A refused write saved no product, so its photos are deleted
 * again. The service-role key stays server-side.
 */
export async function importProductImages<T>(sellerId: string, write: (upload: ProductImageUploader) => Promise<T>): Promise<T> {
  const stored: string[] = [];
  let asked = 0;

  const upload: ProductImageUploader = async (url) => {
    asked += 1;
    if (asked > IMAGE_IMPORTS_PER_REQUEST) return { ok: false, reason: `one request can bring ${IMAGE_IMPORTS_PER_REQUEST} new photos` };
    if (!(await reserveImageImport(sellerId))) return { ok: false, reason: "today's limit of new photos is reached; try again tomorrow" };
    try {
      const image = await fetchPublicImage(url);
      if (!(await countImageImportBytes(sellerId, image.bytes.byteLength))) return { ok: false, reason: "today's limit of new photos is reached; try again tomorrow" };
      const path = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${image.ext}`;
      const { data, error } = await bucket().upload(path, image.bytes, { contentType: image.mime, cacheControl: "31536000", upsert: false });
      if (error || !data?.path) return { ok: false, reason: "could not be stored" };
      stored.push(data.path);
      return { ok: true, path: data.path };
    } catch (error) {
      return { ok: false, reason: (error instanceof SafeFetchError && REASONS[error.code]) || NOT_DOWNLOADED };
    }
  };

  try {
    return await write(upload);
  } catch (error) {
    // After a fault of ours the product may be saved and use them: then they stay.
    if (stored.length && knownError(error)) {
      try {
        const { error: failed } = await bucket().remove(stored);
        if (failed) throw failed;
      } catch (cleanup) {
        logServerError("image", "photos of a refused product not deleted", { count: stored.length }, cleanup);
      }
    }
    throw error;
  }
}
