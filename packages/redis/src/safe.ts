import type { Redis } from "ioredis";
import { cacheRedisConfigured, getCacheRedis, logRedisProblem, redisState } from "./client";

/** After a failure, Redis isn't tried again for this long. */
const CIRCUIT_OPEN_MS = 10_000;

/** Runs `fn` on Redis; with Redis off, failing or too slow, runs `fallback` instead. */
export async function withRedis<T>(fn: (redis: Redis) => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  if (cacheRedisConfigured() && Date.now() >= redisState().circuitOpenUntil) {
    try {
      const redis = await getCacheRedis();
      if (redis) return await fn(redis);
    } catch (error) {
      redisState().circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
      logRedisProblem(error);
    }
  }
  return fallback();
}
