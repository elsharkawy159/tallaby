/**
 * The work one conversion may do. The page is untrusted and the steps that read
 * it are loops over its elements, rules and classes, so every loop that can grow
 * says what it spends: over the limit, or past the deadline, the page is refused
 * as `too_complex`. The limit is a count, so the same page gives the same answer
 * on any machine; the deadline is the net under it for a slow one.
 *
 * The count belongs to the conversion that is running: the converter is
 * synchronous between its few awaits, and puts its own count back after each of
 * them (`keepWork`). Outside a conversion nothing is counted.
 */

export class ImportLimitError extends Error {
  constructor(
    readonly code: "too_many_elements" | "too_deep" | "too_complex" | "too_many_sections",
    readonly params?: Record<string, number>,
  ) {
    super(code);
  }
}

/** One unit is about one element visited or one selector part compared (some 10 ns). A full, real page spends under a tenth of this. */
export const IMPORT_MAX_WORK = 40_000_000;
/** Well under the worker's own hard timeout (`worker-client.server.ts`), so a page is refused with its code, not killed. */
export const IMPORT_DEADLINE_MS = 2500;
const CHECK_EVERY = 50_000;

export type Work = { used: number; nextCheck: number; deadline: number };

let current: Work | null = null;

export function startWork(): Work {
  return (current = { used: 0, nextCheck: CHECK_EVERY, deadline: performance.now() + IMPORT_DEADLINE_MS });
}

export function endWork(work: Work): void {
  if (current === work) current = null;
}

/** Counts `units`; throws `too_complex` over the limit or past the deadline. Never call it inside a `try` that swallows. */
export function spend(units: number): void {
  if (!current || (current.used += units) < current.nextCheck) return;
  current.nextCheck = current.used + CHECK_EVERY;
  if (current.used > IMPORT_MAX_WORK || performance.now() > current.deadline) throw new ImportLimitError("too_complex");
}

/** Call it before an `await`, and what it returns right after: another conversion may have run in between. */
export function keepWork(): () => void {
  const mine = current;
  return () => {
    current = mine;
  };
}
