import { hashIdentity, redisKey } from "./keys";
import { withRedis } from "./safe";

/**
 * Fixed-window rate limiter shared by every instance and app that uses the
 * same `name`, so a limit survives a deploy. Same rules as `createRateLimiter`
 * (packages/lib/src/http/rate-limit.lib.ts): the window starts at the first
 * hit and a refused hit counts nothing. Without Redis it counts in memory.
 *
 * The result is an object so that a forgotten `await` fails to compile on `.ok`.
 */

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export type SharedRateLimiter = {
  /** Counts one hit, unless the key is at its limit. */
  consume: (key: string) => Promise<RateLimitResult>;
  /** Would `consume` pass right now? Counts nothing (peek before, consume after success). */
  peek: (key: string) => Promise<RateLimitResult>;
};

/** Returns 0 when allowed, else the ms left. The first hit sets the value and its expiry in one command. */
const SCRIPT = `
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
if count >= tonumber(ARGV[1]) then return math.max(redis.call('PTTL', KEYS[1]), 1) end
if ARGV[3] == '1' then
  if count == 0 then redis.call('SET', KEYS[1], 1, 'PX', ARGV[2]) else redis.call('INCR', KEYS[1]) end
end
return 0`;

const toResult = (waitMs: number): RateLimitResult =>
  waitMs > 0 ? { ok: false, retryAfterSeconds: Math.ceil(waitMs / 1000) } : { ok: true };

export function createSharedRateLimiter({
  name,
  limit,
  windowMs,
  maxKeys = 10_000,
}: {
  /** Part of the Redis key: unique per limiter, unless two apps share one limit on purpose. */
  name: string;
  limit: number;
  windowMs: number;
  /** In-memory fallback only. */
  maxKeys?: number;
}): SharedRateLimiter {
  const memory = createMemoryWindow(limit, windowMs, maxKeys);

  const hit = (key: string, count: boolean) =>
    withRedis(
      async (redis) =>
        toResult(Number(await redis.eval(SCRIPT, 1, redisKey("rl", name, hashIdentity(key)), limit, windowMs, count ? "1" : "0"))),
      () => toResult(memory(key, count)),
    );

  return { consume: (key) => hit(key, true), peek: (key) => hit(key, false) };
}

/** `createRateLimiter`'s window, answering with the ms left (0 = allowed). */
function createMemoryWindow(limit: number, windowMs: number, maxKeys: number) {
  const hits = new Map<string, { start: number; count: number }>();
  return (key: string, count: boolean): number => {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now - entry.start >= windowMs) {
      if (!count) return 0;
      if (!entry && hits.size >= maxKeys) {
        // Drop the oldest entry (Map keeps insertion order).
        const oldest = hits.keys().next().value;
        if (oldest !== undefined) hits.delete(oldest);
      }
      hits.delete(key);
      hits.set(key, { start: now, count: 1 });
      return 0;
    }
    if (entry.count >= limit) return entry.start + windowMs - now;
    if (count) entry.count += 1;
    return 0;
  };
}
