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

/**
 * Drops markup the parser never reads (scripts other than JSON-LD, styles,
 * SVG, comments) so cheerio parses far less. One pass: a closing tag is only
 * searched forward, and one that isn't there is never searched for again, so
 * a broken page can't make it slow.
 */
export function stripUnusedMarkup (html: string): string {
  // ASCII only, so every offset stays the same as in `html`.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  const open = /<!--|<(script|style|svg|noscript|template)\b[^<>]*>/g;
  const unclosed = new Set<string>();
  let out = "";
  let at = 0;
  for (let match = open.exec(lower); match; match = open.exec(lower)) {
    const tag = match[1];
    const close = tag ? `</${tag}>` : "-->";
    if (unclosed.has(close)) continue;
    const end = lower.indexOf(close, open.lastIndex);
    if (end === -1) {
      unclosed.add(close);
      continue;
    }
    const after = end + close.length;
    if (tag !== "script" || !match[0].includes("application/ld+json")) {
      out += html.slice(at, match.index);
      at = after;
    }
    open.lastIndex = after;
  }
  return out + html.slice(at);
}
