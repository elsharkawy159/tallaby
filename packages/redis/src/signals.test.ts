import { afterEach, describe, expect, it, vi } from "vitest";
import { resetCacheRedis } from "./client";
import { startFakeRedis } from "./fake-redis.testing";
import { redisKey } from "./keys";
import { createSignals, resetSignals } from "./signals";

let redis: Awaited<ReturnType<typeof startFakeRedis>> | null = null;
afterEach(async () => {
  await resetSignals();
  await resetCacheRedis();
  await redis?.stop();
  redis = null;
  vi.unstubAllEnvs();
});

describe("signals", () => {
  it("reach every listener of the key in this process without Redis, and stop when asked", async () => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    const [sender, receiver] = [createSignals("t"), createSignals("t")];
    const [mona, second, omar] = [vi.fn(), vi.fn(), vi.fn()];
    const stop = receiver.listen("mona", mona);
    receiver.listen("mona", second);
    receiver.listen("omar", omar);
    await sender.send("mona");
    stop();
    await sender.send("mona");
    expect([mona.mock.calls.length, second.mock.calls.length, omar.mock.calls.length]).toEqual([1, 2, 0]);
    await createSignals("another").send("omar");
    expect(omar).not.toHaveBeenCalled();
  });

  it("go to the other instances once, and what they send arrives", async () => {
    const channel = redisKey("signal", "t");
    redis = await startFakeRedis(([command, , message]) => {
      if (command!.toLowerCase() === "subscribe") return push("subscribe", channel) + ":1\r\n";
      if (command!.toLowerCase() === "publish") {
        // What Redis does: every subscriber hears it, the sender's own process too.
        redis!.broadcast(`${push("message", channel)}$${message!.length}\r\n${message}\r\n`);
        return ":1\r\n";
      }
      return "+OK\r\n";
    });
    vi.stubEnv("REDIS_CACHE_URL", redis.url);
    const signals = createSignals("t");
    const heard = vi.fn();
    signals.listen("mona", heard);
    await vi.waitFor(() => expect(redis!.commands.some(([command]) => command!.toLowerCase() === "subscribe")).toBe(true));
    await signals.send("mona");
    expect(redis.commands.filter(([command]) => command!.toLowerCase() === "publish")).toHaveLength(1);
    redis.broadcast(`${push("message", channel)}$10\r\nother mona\r\n`);
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2));
  });
});

/** The start of a RESP3 push of three parts; the caller adds the third. */
const push = (kind: string, channel: string) => `>3\r\n$${kind.length}\r\n${kind}\r\n$${channel.length}\r\n${channel}\r\n`;
