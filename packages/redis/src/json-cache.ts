import { withRedis } from "./safe";

/** Small JSON values with a time limit. Never throws: a problem reads as a miss and drops the write. */

const MAX_VALUE_BYTES = 256 * 1024;
/** ±10%, so entries written together don't expire together. */
const TTL_JITTER = 0.1;

export async function readJson<T>(key: string): Promise<T | undefined> {
  const raw = await withRedis((redis) => redis.get(key), () => null);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

export async function writeJson(key: string, value: unknown, ttlMs: number): Promise<void> {
  if (!(ttlMs > 0) || !isJsonSafe(value)) return;
  const raw = JSON.stringify(value);
  if (Buffer.byteLength(raw) > MAX_VALUE_BYTES) return;
  const ttl = Math.max(1, Math.round(ttlMs * (1 - TTL_JITTER + Math.random() * 2 * TTL_JITTER)));
  await withRedis<unknown>((redis) => redis.set(key, raw, "PX", ttl), () => undefined);
}

/** True when the value reads back the same from JSON (no Date, Map, NaN, cycle, …); an undefined property is just left out. */
function isJsonSafe(value: unknown, depth = 0): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || depth > 100) return false;
  if (Array.isArray(value)) return value.every((item) => isJsonSafe(item, depth + 1));
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Object.values(value).every((item) => item === undefined || isJsonSafe(item, depth + 1));
}
