import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cacheRedisConfigured, getCacheRedis, resetCacheRedis } from "./client";
import { bulk, startFakeRedis } from "./fake-redis.testing";
import { withRedis } from "./safe";

const loaded = vi.hoisted(() => ({ ioredis: 0 }));
vi.mock("ioredis", async (importOriginal) => {
  loaded.ioredis += 1;
  return importOriginal();
});

const read = () => withRedis((redis) => redis.get("k"), () => "fallback");

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  await resetCacheRedis();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Redis off", () => {
  it("uses the fallback, loads no client and logs nothing", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    expect(cacheRedisConfigured()).toBe(false);
    expect(await getCacheRedis()).toBeNull();
    expect(await read()).toBe("fallback");
    expect(loaded.ioredis).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("is off during next build even with the URL set", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "redis://127.0.0.1:1");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(await read()).toBe("fallback");
    expect(loaded.ioredis).toBe(0);
  });
});

describe("withRedis", () => {
  it("answers from Redis over one connection, even when the first calls come together", async () => {
    const server = await startFakeRedis(() => bulk("stored"));
    vi.stubEnv("REDIS_CACHE_URL", server.url);
    expect(await Promise.all([read(), read(), read()])).toEqual(["stored", "stored", "stored"]);
    expect(server.opened()).toBe(1);
    expect(warn).not.toHaveBeenCalled();
    await server.stop();
  });

  it("falls back when a command gets no answer in time, then skips Redis for 10 s and opens a new connection", async () => {
    let silent = true;
    const server = await startFakeRedis(() => (silent ? null : bulk("stored")));
    vi.stubEnv("REDIS_CACHE_URL", server.url);
    await getCacheRedis();

    const started = Date.now();
    expect(await read()).toBe("fallback");
    expect(Date.now() - started).toBeLessThan(500);
    expect(server.commands).toHaveLength(1);

    silent = false;
    expect(await read()).toBe("fallback");
    expect(server.commands).toHaveLength(1);

    // The silent connection is dropped after a second; a new one takes over.
    await vi.waitFor(async () => expect([server.opened(), (await getCacheRedis())?.status]).toEqual([2, "ready"]), 4_000);
    vi.spyOn(Date, "now").mockReturnValue(started + 11_000);
    expect(await read()).toBe("stored");
    await server.stop();
  });

  it("falls back when nothing listens, logging once and never the address", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "redis://user:hunter2@127.0.0.1:1");
    for (let i = 0; i < 3; i++) expect(await read()).toBe("fallback");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toContain("ECONNREFUSED");
    expect(line).not.toMatch(/hunter2|127\.0\.0\.1/);
  });

  it("falls back when Redis goes away mid-way", async () => {
    const server = await startFakeRedis(() => bulk("stored"));
    vi.stubEnv("REDIS_CACHE_URL", server.url);
    expect(await read()).toBe("stored");
    await server.stop();
    expect(await read()).toBe("fallback");
  });

  it("falls back on an error reply", async () => {
    const server = await startFakeRedis(() => "-NOPERM no permissions\r\n");
    vi.stubEnv("REDIS_CACHE_URL", server.url);
    expect(await read()).toBe("fallback");
    expect(String(warn.mock.calls[0]?.[0])).toContain("NOPERM");
    await server.stop();
  });

  it("lets an error from the fallback through", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    await expect(withRedis(async () => 1, () => Promise.reject(new Error("mine")))).rejects.toThrow("mine");
  });
});
