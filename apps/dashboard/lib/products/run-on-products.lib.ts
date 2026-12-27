import { TRASH_MAX_IDS } from "@workspace/lib/products/trash";

/** What one request takes: the Trash actions drop every id over it, and publishing more can outlast a request. */
const REQUEST_IDS = TRASH_MAX_IDS;

/**
 * A bulk action on any number of products, one request after another. It stops
 * at the first request that fails or loses its connection: `unsent` is that
 * request's products and the ones after it.
 */
export async function runOnProducts<R extends { success: boolean }>(
  ids: readonly string[],
  send: (part: string[]) => Promise<R>,
  onProgress?: (done: number) => void,
): Promise<{ results: Extract<R, { success: true }>[]; unsent: string[] }> {
  const results: Extract<R, { success: true }>[] = [];
  for (let from = 0; from < ids.length; from += REQUEST_IDS) {
    const part = ids.slice(from, from + REQUEST_IDS);
    const result = await send(part).catch(() => null);
    if (!result?.success) return { results, unsent: ids.slice(from) };
    results.push(result as Extract<R, { success: true }>);
    onProgress?.(from + part.length);
  }
  return { results, unsent: [] };
}
