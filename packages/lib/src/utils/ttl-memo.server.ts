/**
 * A tiny in-process memo with a time limit, for global settings that every page
 * render reads (owner, 2026-11-30: platform switches, billing settings and the
 * exchange rate may be up to 60 s behind in renders and read-only displays).
 *
 * Per server process, keyed by the setting key. Callers that arrive while a read
 * is in flight share its promise, so a burst of renders makes one query. A read
 * that rejects is dropped at once, so the next caller tries again: an error is
 * never served from memory. Not `@workspace/cache` and never shared across
 * processes. Money and ledger writes must read the setting fresh instead.
 */
export type TtlMemo<K, V> = {
  get(key: K, read: () => Promise<V>): Promise<V>;
  /** Forget every entry (tests). */
  clear(): void;
};

export function createTtlMemo<K, V>(ttlMs: number, now: () => number = Date.now): TtlMemo<K, V> {
  const entries = new Map<K, { promise: Promise<V>; expiresAt: number }>();

  return {
    get(key, read) {
      const hit = entries.get(key);
      if (hit && hit.expiresAt > now()) return hit.promise;

      const promise = read();
      // The clock starts when the read starts, so a slow read never extends the window.
      const entry = { promise, expiresAt: now() + ttlMs };
      entries.set(key, entry);
      promise.catch(() => {
        // Only drop our own entry: a newer read may already have replaced it.
        if (entries.get(key) === entry) entries.delete(key);
      });
      return promise;
    },
    clear() {
      entries.clear();
    },
  };
}

/** The window the owner approved for global settings in renders (2026-11-30). */
export const SETTINGS_MEMO_TTL_MS = 60_000;
