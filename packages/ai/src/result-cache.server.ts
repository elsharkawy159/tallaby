import { createHash } from "node:crypto"
import { cacheRedisConfigured, readJson, redisKey, writeJson } from "@workspace/redis"

/**
 * A short-lived cache of model answers (docs/ai.md, cost rule
 * "never pay twice"). The same seller sending the same input to the same
 * feature within the TTL gets the stored answer: no model call, no usage row,
 * nothing counted toward the daily cap. Kept in this process's memory, and in
 * Redis too when it is on (`readSharedResult`), so an answer survives a deploy.
 * Best effort only: a miss just calls the model.
 *
 * `createResultCache` makes a separate one for a feature that keeps many small
 * answers (the website translation memory), so it never pushes the shared
 * cache's entries out.
 */

type Entry = { value: unknown; expiresAt: number }

export type ResultCache = {
  read<T>(key: string, now?: number): T | undefined
  write(key: string, value: unknown, ttlMs: number, now?: number): void
  clear(): void
}

/** An LRU-by-insertion cache of at most `maxEntries`, with a TTL per entry. */
export function createResultCache(maxEntries: number): ResultCache {
  const entries = new Map<string, Entry>()
  return {
    read<T>(key: string, now = Date.now()): T | undefined {
      const entry = entries.get(key)
      if (!entry) return undefined
      if (entry.expiresAt <= now) {
        entries.delete(key)
        return undefined
      }
      return entry.value as T
    },
    write(key: string, value: unknown, ttlMs: number, now = Date.now()): void {
      if (ttlMs <= 0) return
      entries.delete(key)
      entries.set(key, { value, expiresAt: now + ttlMs })
      // Map keeps insertion order, so the first key is the oldest.
      while (entries.size > maxEntries) entries.delete(entries.keys().next().value as string)
    },
    clear(): void {
      entries.clear()
    },
  }
}

const MAX_ENTRIES = 200
const shared = createResultCache(MAX_ENTRIES)

/** sha256 over every part, each length-prefixed so part boundaries cannot collide. */
export function resultCacheKey(parts: ReadonlyArray<string | Uint8Array>): string {
  const hash = createHash("sha256")
  for (const part of parts) {
    const bytes = typeof part === "string" ? Buffer.from(part, "utf8") : part
    hash.update(`${bytes.length}:`)
    hash.update(bytes)
  }
  return hash.digest("hex")
}

export function readCachedResult<T>(key: string, now = Date.now()): T | undefined {
  return shared.read<T>(key, now)
}

export function writeCachedResult(key: string, value: unknown, ttlMs: number, now = Date.now()): void {
  shared.write(key, value, ttlMs, now)
}

/** Where one answer lives. The Redis key names the seller, so two sellers can never share an answer. */
export type SharedResultRef = {
  /** The full request's hash (`resultCacheKey`), seller included. */
  key: string
  sellerId: string
  feature: string
  /** The answer's shape; null keeps the answer out of Redis, where it could outlive a deploy that changes the shape. */
  shape: string | null
}

type StoredResult = { value: unknown; expiresAt: number }

const redisKeyOf = ({ key, sellerId, feature, shape }: SharedResultRef): string | null =>
  cacheRedisConfigured() && sellerId && shape ? redisKey("ai", sellerId, feature, resultCacheKey([key, shape])) : null

/** `readCachedResult`, then Redis. */
export async function readSharedResult<T>(ref: SharedResultRef): Promise<T | undefined> {
  const local = readCachedResult<T>(ref.key)
  if (local !== undefined) return local
  const key = redisKeyOf(ref)
  if (!key) return undefined
  const stored = await readJson<StoredResult>(key)
  const left = stored ? stored.expiresAt - Date.now() : 0
  if (!stored || !(left > 0)) return undefined
  writeCachedResult(ref.key, stored.value, left)
  return stored.value as T
}

/** `writeCachedResult`, and Redis. */
export async function writeSharedResult(ref: SharedResultRef, value: unknown, ttlMs: number): Promise<void> {
  writeCachedResult(ref.key, value, ttlMs)
  const key = redisKeyOf(ref)
  if (key) await writeJson(key, { value, expiresAt: Date.now() + ttlMs } satisfies StoredResult, ttlMs)
}

/** Test seam. */
export function clearResultCache(): void {
  shared.clear()
}
