import { convertHtmlInWorker } from "@workspace/store-sections/code-import-worker";
import type { ConvertHtmlOptions, ConvertHtmlResult } from "@workspace/store-sections/code-import-types";

/** Each conversion is a thread with up to 256 MB, so this server runs few at once. One takes well under a second. */
export const MAX_CONVERSIONS = 2;

const running = new Set<string>();

/**
 * Converts a seller's pasted page in its own thread (ROADMAP F-119e), never
 * here. Null when the seller already has one running or the server has enough
 * of them: try again in a moment. Throws when the thread can't run.
 */
export async function convertForSeller(sellerId: string, html: string, options: ConvertHtmlOptions): Promise<ConvertHtmlResult | null> {
  if (running.has(sellerId) || running.size >= MAX_CONVERSIONS) return null;
  running.add(sellerId);
  try {
    return await convertHtmlInWorker(html, options);
  } finally {
    running.delete(sellerId);
  }
}
