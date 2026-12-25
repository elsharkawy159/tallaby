import type { Redis } from "ioredis";

/**
 * The cache Redis connection (docs/plans/redis-bullmq.md §10.2): one per
 * process, opened on first use. REDIS_CACHE_URL unset = no Redis: ioredis is
 * never loaded and every caller uses its fallback.
 */

const CONNECT_TIMEOUT_MS = 1_000;
const COMMAND_TIMEOUT_MS = 100;
/** A connection that stays silent this long after a command is dropped and opened again. */
const SOCKET_TIMEOUT_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 5_000;
const LOG_EVERY_MS = 60_000;

type RedisState = {
  client: Promise<Redis | null> | null;
  /** While in the future, `withRedis` goes straight to the fallback. */
  circuitOpenUntil: number;
  lastLogAt: number;
};

// On globalThis: Next can load this module more than once in a process.
const globalStore = globalThis as typeof globalThis & { __tallabyCacheRedis?: RedisState };

export function redisState(): RedisState {
  return (globalStore.__tallabyCacheRedis ??= { client: null, circuitOpenUntil: 0, lastLogAt: 0 });
}

export function cacheRedisConfigured(): boolean {
  return Boolean(process.env.REDIS_CACHE_URL) && process.env.NEXT_PHASE !== "phase-production-build";
}

/** At most one line a minute. Only the error's code or name: its message can hold the host. */
export function logRedisProblem(error: unknown): void {
  const state = redisState();
  const now = Date.now();
  if (now - state.lastLogAt < LOG_EVERY_MS) return;
  state.lastLogAt = now;
  const { code, name, message } = (error ?? {}) as { code?: unknown; name?: unknown; message?: unknown };
  // A reply error's message starts with its Redis code: "NOPERM …", "OOM …".
  const reply = name === "ReplyError" ? /^[A-Z]+/.exec(String(message))?.[0] : undefined;
  console.warn(`[redis] unavailable, using the fallback (${String(code ?? reply ?? name ?? "unknown")})`);
}

/** The shared client, after its first connection attempt (1 s at most); null when Redis is off. */
export async function getCacheRedis(): Promise<Redis | null> {
  const url = process.env.REDIS_CACHE_URL;
  if (!url || !cacheRedisConfigured()) return null;
  return (redisState().client ??= connect(url));
}

async function connect(url: string): Promise<Redis | null> {
  try {
    const { Redis: RedisClient } = await import("ioredis");
    const client = new RedisClient(url, {
      lazyConnect: true,
      connectTimeout: CONNECT_TIMEOUT_MS,
      commandTimeout: COMMAND_TIMEOUT_MS,
      socketTimeout: SOCKET_TIMEOUT_MS,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (attempt) => Math.min(attempt * 200, MAX_RECONNECT_DELAY_MS),
    });
    client.on("error", logRedisProblem);
    // A failed first attempt keeps reconnecting in the background.
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      client.connect().catch(logRedisProblem),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, CONNECT_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    return client;
  } catch (error) {
    logRedisProblem(error);
    return null;
  }
}

/** Test seam: closes the connection and forgets the circuit. */
export async function resetCacheRedis(): Promise<void> {
  const { client } = redisState();
  delete globalStore.__tallabyCacheRedis;
  (await client)?.disconnect();
}
