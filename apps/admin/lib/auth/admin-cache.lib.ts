/**
 * Who passed the proxy's admin check in the last minute (owner, 2026-12-03).
 * The proxy runs for every click, prefetch and poll, and asked the database each
 * time: 5,300 requests a day for one admin. Only a "yes" is kept, so a new admin
 * gets in at once, and a removed one is refused at once by the admin layout and
 * actions, which still read the account every time (lib/auth/admin-auth.ts).
 */
const TTL_MS = 60_000;
const MAX = 200;

export function createAdminCache(now: () => number = Date.now) {
  const seen = new Map<string, { role: string; until: number }>();
  return {
    /** The role, or null when it must be read again. */
    get(userId: string): string | null {
      const hit = seen.get(userId);
      if (!hit) return null;
      if (hit.until > now()) return hit.role;
      seen.delete(userId);
      return null;
    },
    set(userId: string, role: string): void {
      if (seen.size >= MAX) seen.clear();
      seen.set(userId, { role, until: now() + TTL_MS });
    },
  };
}

export const adminCache = createAdminCache();
