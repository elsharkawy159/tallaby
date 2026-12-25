import { afterEach, describe, expect, it, vi } from "vitest";
import { resetCacheRedis } from "./client";
import { bulk, startFakeRedis } from "./fake-redis.testing";
import { readJson, writeJson } from "./json-cache";

async function useServer(reply: (command: string[]) => string | null) {
  const server = await startFakeRedis(reply);
  vi.stubEnv("REDIS_CACHE_URL", server.url);
  return server;
}

afterEach(async () => {
  await resetCacheRedis();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("json cache", () => {
  it("reads a value, a stored null, a missing key and broken JSON", async () => {
    const values: Record<string, string> = { a: bulk('{"x":1}'), nul: bulk("null"), bad: bulk("{") };
    const server = await useServer(([, key]) => values[key!] ?? "$-1\r\n");
    expect(await readJson("a")).toEqual({ x: 1 });
    expect(await readJson("nul")).toBeNull();
    expect(await readJson("missing")).toBeUndefined();
    expect(await readJson("bad")).toBeUndefined();
    await server.stop();
  });

  it("writes with an expiry within 10% of the one asked for", async () => {
    const server = await useServer(() => "+OK\r\n");
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.5).mockReturnValueOnce(1);
    for (let i = 0; i < 3; i++) await writeJson("k", { a: i }, 1000);
    expect(server.commands.map(([, , , unit, ttl]) => [unit, ttl])).toEqual([["PX", "900"], ["PX", "1000"], ["PX", "1100"]]);
    await server.stop();
  });

  it("doesn't write a value that is too big, not JSON, or without a time limit", async () => {
    const server = await useServer(() => "+OK\r\n");
    await writeJson("k", "x".repeat(256 * 1024), 1000);
    await writeJson("k", { at: new Date(0) }, 1000);
    await writeJson("k", { n: Number.NaN }, 1000);
    await writeJson("k", undefined, 1000);
    await writeJson("k", { ok: true }, 0);
    expect(server.commands).toEqual([]);
    await writeJson("k", { ok: true, gone: undefined }, 1000);
    expect(server.commands[0]?.[2]).toBe('{"ok":true}');
    await server.stop();
  });

  it("is a miss and a no-op without Redis", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    await writeJson("k", 1, 1000);
    expect(await readJson("k")).toBeUndefined();
  });
});
