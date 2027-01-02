import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getCacheRedis, resetCacheRedis } from "./client";
import { readJson, writeJson } from "./json-cache";
import { hashIdentity, redisKey } from "./keys";
import { createOnlineList } from "./online";
import { createSharedRateLimiter } from "./rate-limit";

/** Against a REAL Redis; skipped entirely when TEST_REDIS_URL is not set. Every key is random and expires. */
const TEST_REDIS_URL = process.env.TEST_REDIS_URL;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!TEST_REDIS_URL)("redis (integration)", () => {
  beforeAll(() => {
    vi.stubEnv("REDIS_CACHE_URL", TEST_REDIS_URL ?? "");
    vi.stubEnv("APP_ENV", "test");
  });
  afterAll(async () => {
    await resetCacheRedis();
    vi.unstubAllEnvs();
  });

  const limiterFor = (limit: number, windowMs: number) => {
    const name = `it-${randomUUID()}`;
    return { name, limiter: createSharedRateLimiter({ name, limit, windowMs }) };
  };

  it("allows up to the limit, refuses without moving the window, then starts a new one", async () => {
    const { name, limiter } = limiterFor(2, 1_500);
    expect(await limiter.consume("a")).toEqual({ ok: true });
    expect(await limiter.consume("a")).toEqual({ ok: true });
    expect(await limiter.consume("a")).toEqual({ ok: false, retryAfterSeconds: 2 });
    expect((await limiter.consume("b")).ok).toBe(true);
    const redis = (await getCacheRedis())!;
    const ttl = await redis.pttl(redisKey("rl", name, hashIdentity("a")));
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(1_500);
    await wait(1_600);
    expect((await limiter.consume("a")).ok).toBe(true);
  });

  it("peek counts nothing and creates no key", async () => {
    const { name, limiter } = limiterFor(1, 5_000);
    for (let i = 0; i < 3; i++) expect(await limiter.peek("a")).toEqual({ ok: true });
    expect(await (await getCacheRedis())!.exists(redisKey("rl", name, hashIdentity("a")))).toBe(0);
    await limiter.consume("a");
    expect((await limiter.peek("a")).ok).toBe(false);
  });

  it("lets exactly the limit through when hits come together, across two limiters of one name", async () => {
    const { name, limiter } = limiterFor(5, 5_000);
    const other = createSharedRateLimiter({ name, limit: 5, windowMs: 5_000 });
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? limiter : other).consume("a")));
    expect(results.filter((result) => result.ok)).toHaveLength(5);
  });

  it("counts each person online once", async () => {
    const name = `it-${randomUUID()}`;
    const online = createOnlineList(name);
    expect(await online.count()).toBe(0);
    await online.touch("mona");
    await online.touch("mona");
    await online.touch("omar");
    expect(await online.count()).toBe(2);
    const redis = (await getCacheRedis())!;
    const key = redisKey("online", name);
    expect(await redis.pttl(key)).toBeGreaterThan(0);
    // Long gone: not counted, and taken out by the next beat.
    await redis.zadd(key, 1, "sara");
    expect(await online.count()).toBe(2);
    await online.touch("omar");
    expect(await redis.zcard(key)).toBe(2);
  });

  it("stores JSON with an expiry", async () => {
    const key = redisKey("it", randomUUID());
    await writeJson(key, { name: "قميص" }, 5_000);
    expect(await readJson(key)).toEqual({ name: "قميص" });
    expect(await (await getCacheRedis())!.pttl(key)).toBeGreaterThan(0);
  });
});
