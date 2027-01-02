import { afterEach, describe, expect, it, vi } from "vitest";
import { resetCacheRedis } from "./client";
import { startFakeRedis } from "./fake-redis.testing";
import { redisKey } from "./keys";
import { createOnlineList, ONLINE_KEEP_MS } from "./online";
import { resetSignals } from "./signals";

let redis: Awaited<ReturnType<typeof startFakeRedis>> | null = null;
afterEach(async () => {
  await resetSignals();
  await resetCacheRedis();
  await redis?.stop();
  redis = null;
  vi.unstubAllEnvs();
});

describe("who is online", () => {
  it("has no number without Redis, and says nothing", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    const online = createOnlineList("t");
    const heard = vi.fn();
    online.listen(heard);
    await online.touch("mona");
    expect(await online.count()).toBeNull();
    expect(heard).not.toHaveBeenCalled();
  });

  it("tells listeners only when somebody came or went, and counts who was heard from lately", async () => {
    let changed = 1;
    redis = await startFakeRedis(([command]) => {
      const name = command!.toLowerCase();
      if (name === "eval") return `:${changed}\r\n`;
      if (name === "zcount") return ":3\r\n";
      // `subscribe` is left unanswered: this test hears its own process only.
      return name === "subscribe" ? null : ":0\r\n";
    });
    vi.stubEnv("REDIS_CACHE_URL", redis.url);
    const online = createOnlineList("t");
    const heard = vi.fn();
    const stop = online.listen(heard);
    await online.touch("mona");
    expect(heard).toHaveBeenCalledTimes(1);
    changed = 0;
    await online.touch("mona");
    expect(heard).toHaveBeenCalledTimes(1);
    changed = 1;
    stop();
    await online.touch("omar");
    expect(heard).toHaveBeenCalledTimes(1);

    const before = Date.now();
    expect(await online.count()).toBe(3);
    const [, key, from, to] = redis.commands.find(([command]) => command!.toLowerCase() === "zcount")!;
    expect([key, to]).toEqual([redisKey("online", "t"), "+inf"]);
    expect(Number(from!.slice(1))).toBeGreaterThanOrEqual(before - ONLINE_KEEP_MS);
  });
});
