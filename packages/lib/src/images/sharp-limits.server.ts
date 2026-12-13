/**
 * Shared limits for every server-side image job on `sharp` (photo shrinking,
 * brand image edits). Server only; `sharp` itself is imported by the callers
 * with a dynamic `import("sharp")` so a host without the native library still
 * loads the module.
 */

/** About 64 megapixels: a larger decoded image is never opened (decompression bombs). */
export const MAX_INPUT_PIXELS = 64_000_000;
export const SHARP_TIMEOUT_SECONDS = 20;
/** Encoding is CPU and memory heavy and imports send many photos at once: two at a time for the whole server. */
export const SHARP_AT_ONCE = 2;

let running = 0;
const waiting: (() => void)[] = [];

/** Runs `run` when one of the `SHARP_AT_ONCE` slots is free (shared by every caller in this process). */
export async function withSharpSlot<T>(run: () => Promise<T>): Promise<T> {
  if (running >= SHARP_AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  else running += 1;
  try {
    return await run();
  } finally {
    // A waiting job takes over this slot, so the count stays the same.
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}
