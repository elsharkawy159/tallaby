/**
 * A same-origin dashboard path from an untrusted value (a query parameter, a
 * form field). Moved here from the retired open-store route (F-145d); the
 * top-up return (`lib/wallet/top-up-return.lib.ts`) uses it. Pure.
 */

/** Longest path accepted; anything longer becomes `/`. */
export const SAFE_PATH_MAX = 512;

/**
 * A dashboard path only. It must start with exactly one `/`, have no
 * backslash, control character or scheme, and not be an /api route; anything
 * else becomes `/`.
 */
export function safeDashboardPath(value: string | null | undefined): string {
  if (typeof value !== "string" || value.length === 0 || value.length > SAFE_PATH_MAX) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // A backslash is read as `/` by browsers (`/\evil.com`); control characters can split headers.
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  if (/^\/api(?:[/?#]|$)/i.test(value)) return "/";
  // Belt and braces: it must still resolve on the same origin.
  try {
    const base = "http://dashboard.invalid";
    if (new URL(value, base).origin !== base) return "/";
  } catch {
    return "/";
  }
  return value;
}
