import { createHash, createHmac } from "node:crypto";

/**
 * Redis key names (docs/plans/redis-bullmq.md §5.2):
 * `tby:<env>:v1:<use>:…`. Every part is escaped, so a `:` inside a value can
 * never form another key.
 */

const VERSION = "v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Used only when no secret is set (local development). */
const FALLBACK_SALT = "tallaby-redis-identity";

const escapePart = (part: string) => part.replace(/[%:]/g, (char) => (char === "%" ? "%25" : "%3A"));

export function redisKey(use: string, ...parts: string[]): string {
  const env = process.env.APP_ENV || process.env.NODE_ENV || "development";
  return ["tby", env, VERSION, use, ...parts].map(escapePart).join(":");
}

/** A key for one store's data. Both ids come from the session or the request host, never the client. */
export function storeKey(use: string, ids: { sellerId: string; storeId: string }, ...parts: string[]): string {
  if (!UUID.test(ids.sellerId) || !UUID.test(ids.storeId)) throw new Error("storeKey needs a seller id and a store id");
  return redisKey(use, ids.sellerId.toLowerCase(), ids.storeId.toLowerCase(), ...parts);
}

/**
 * An IP, phone or email as it may appear in a key: a keyed hash, never the
 * value. REVALIDATE_SECRET is the one secret every app already shares, so a
 * limiter used by two apps hashes the same visitor to the same key.
 */
export function hashIdentity(value: string): string {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return createHash("sha256").update(`${FALLBACK_SALT}:${value}`).digest("hex");
  return createHmac("sha256", secret).update(`${FALLBACK_SALT}:${value}`).digest("hex");
}
