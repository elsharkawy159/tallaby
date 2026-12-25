import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetCacheRedis } from "./client";
import { startFakeRedis } from "./fake-redis.testing";
import { createSharedRateLimiter } from "./rate-limit";

afterEach(async () => {
  await resetCacheRedis();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("createSharedRateLimiter without Redis", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.useFakeTimers({ now: 1_000_000 });
  });

  it("allows up to the limit, then refuses until the window from the first hit ends", async () => {
    const limiter = createSharedRateLimiter({ name: "t", limit: 2, windowMs: 10_000 });
    expect(await limiter.consume("a")).toEqual({ ok: true });
    vi.advanceTimersByTime(4_000);
    expect(await limiter.consume("a")).toEqual({ ok: true });
    expect(await limiter.consume("a")).toEqual({ ok: false, retryAfterSeconds: 6 });
    // A refused hit doesn't move the window.
    vi.advanceTimersByTime(5_999);
    expect(await limiter.consume("a")).toEqual({ ok: false, retryAfterSeconds: 1 });
    vi.advanceTimersByTime(1);
    expect(await limiter.consume("a")).toEqual({ ok: true });
  });

  it("counts each key alone", async () => {
    const limiter = createSharedRateLimiter({ name: "t", limit: 1, windowMs: 1000 });
    await limiter.consume("a");
    expect((await limiter.consume("a")).ok).toBe(false);
    expect((await limiter.consume("b")).ok).toBe(true);
  });

  it("peek counts nothing", async () => {
    const limiter = createSharedRateLimiter({ name: "t", limit: 1, windowMs: 1000 });
    for (let i = 0; i < 5; i++) expect(await limiter.peek("a")).toEqual({ ok: true });
    await limiter.consume("a");
    expect(await limiter.peek("a")).toEqual({ ok: false, retryAfterSeconds: 1 });
    vi.advanceTimersByTime(1000);
    expect(await limiter.peek("a")).toEqual({ ok: true });
  });

  it("makes a forgotten await a type error", () => {
    const limiter = createSharedRateLimiter({ name: "t", limit: 1, windowMs: 1000 });
    // @ts-expect-error a Promise has no `ok`
    expect(limiter.consume("a").ok).toBeUndefined();
  });

  it("drops the oldest key when full", async () => {
    const limiter = createSharedRateLimiter({ name: "t", limit: 1, windowMs: 1000, maxKeys: 2 });
    for (const key of ["a", "b", "c"]) await limiter.consume(key);
    expect((await limiter.peek("a")).ok).toBe(true);
    expect((await limiter.peek("b")).ok).toBe(false);
  });
});

describe("createSharedRateLimiter with Redis", () => {
  it("sends the hashed key, the limit, the window and whether to count", async () => {
    const server = await startFakeRedis((command) => (command.at(-1) === "1" ? ":1500\r\n" : ":0\r\n"));
    vi.stubEnv("REDIS_CACHE_URL", server.url);
    vi.stubEnv("APP_ENV", "test");
    const limiter = createSharedRateLimiter({ name: "signup", limit: 8, windowMs: 600_000 });
    expect(await limiter.consume("1.2.3.4")).toEqual({ ok: false, retryAfterSeconds: 2 });
    expect(await limiter.peek("1.2.3.4")).toEqual({ ok: true });
    for (const [index, count] of ["1", "0"].entries()) {
      const [name, , keys, key, ...args] = server.commands[index]!;
      expect([name!.toLowerCase(), keys, ...args]).toEqual(["eval", "1", "8", "600000", count]);
      expect(key).toMatch(/^tby:test:v1:rl:signup:[0-9a-f]{64}$/);
    }
    await server.stop();
  });

  it("keeps limiting in memory when Redis is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("REDIS_CACHE_URL", "redis://127.0.0.1:1");
    const limiter = createSharedRateLimiter({ name: "t", limit: 1, windowMs: 60_000 });
    expect((await limiter.consume("a")).ok).toBe(true);
    expect((await limiter.consume("a")).ok).toBe(false);
  });
});
