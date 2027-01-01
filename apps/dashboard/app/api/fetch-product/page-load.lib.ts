/**
 * Keeps link imports from freezing the dashboard server (2026-11-30: many
 * parallel bulk imports did). Pages are parsed on the main thread, so a slot
 * covers the download AND the parsing, and few run at once.
 */
export class PageQueueFullError extends Error {}

/** Runs at most `maxActive` jobs at a time; up to `maxQueued` wait in order, the rest throw PageQueueFullError. */
export function createPageSlots ({ maxActive, maxQueued }: { maxActive: number; maxQueued: number }) {
  let active = 0;
  const queue: Array<() => void> = [];

  return async function withPageSlot<T> (run: () => Promise<T>): Promise<T> {
    if (active >= maxActive) {
      if (queue.length >= maxQueued) throw new PageQueueFullError();
      await new Promise<void>((resolve) => queue.push(resolve));
    } else {
      active++;
    }
    try {
      return await run();
    } finally {
      const next = queue.shift();
      if (next) next(); // hands the slot over, `active` unchanged
      else active--;
    }
  };
}
