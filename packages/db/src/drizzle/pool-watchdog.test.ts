import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPoolWatchdog,
  nextFailureCount,
  resetPoolWatchdogFlagForTests,
  startPoolWatchdog,
  succeedsWithin,
  type PoolProbeClient,
} from "./pool-watchdog";

const never = () => new Promise<never>(() => {});

function setup(probe: () => PromiseLike<unknown>, freshOk: boolean) {
  const exit = vi.fn();
  const logger = { error: vi.fn(), warn: vi.fn() };
  const checkFreshConnection = vi.fn(async () => freshOk);
  const watchdog = createPoolWatchdog(probe, {
    exit,
    logger,
    checkFreshConnection,
    probeTimeoutMs: 100,
    failureThreshold: 3,
  });
  return { watchdog, exit, logger, checkFreshConnection };
}

/** Runs one tick whose probe hangs, letting the timeout fire. */
async function hangingTick(tick: () => Promise<void>) {
  const done = tick();
  await vi.advanceTimersByTimeAsync(100);
  await done;
}

describe("pool watchdog", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetPoolWatchdogFlagForTests();
  });
  afterEach(() => {
    vi.useRealTimers();
    resetPoolWatchdogFlagForTests();
  });

  it("counts failures and resets on success", () => {
    expect(nextFailureCount(0, false)).toBe(1);
    expect(nextFailureCount(2, false)).toBe(3);
    expect(nextFailureCount(2, true)).toBe(0);
  });

  it("treats a hung or rejected probe as a failure", async () => {
    const hung = succeedsWithin(never, 50);
    await vi.advanceTimersByTimeAsync(50);
    await expect(hung).resolves.toBe(false);
    await expect(succeedsWithin(() => Promise.reject(new Error("x")), 50)).resolves.toBe(false);
    await expect(succeedsWithin(async () => 1, 50)).resolves.toBe(true);
  });

  it("a success resets the streak, so two failures around it never exit", async () => {
    let fail = true;
    const { watchdog, exit, checkFreshConnection } = setup(
      () => (fail ? Promise.reject(new Error("down")) : Promise.resolve(1)),
      true,
    );
    await watchdog.tick();
    await watchdog.tick();
    fail = false;
    await watchdog.tick();
    fail = true;
    await watchdog.tick();
    await watchdog.tick();
    expect(checkFreshConnection).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });

  it("exits once after 3 timeouts when a fresh connection works", async () => {
    const { watchdog, exit, logger, checkFreshConnection } = setup(never, true);
    await hangingTick(watchdog.tick);
    await hangingTick(watchdog.tick);
    expect(checkFreshConnection).not.toHaveBeenCalled();
    await hangingTick(watchdog.tick);
    expect(checkFreshConnection).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0]?.[0]).toContain("pool wedged");
  });

  it("does not exit when the fresh connection fails too, and warns once per streak", async () => {
    const { watchdog, exit, logger, checkFreshConnection } = setup(never, false);
    for (let i = 0; i < 5; i++) await hangingTick(watchdog.tick);
    expect(checkFreshConnection).toHaveBeenCalledTimes(3);
    expect(exit).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("skips a tick while the previous probe is still pending", async () => {
    const probe = vi.fn(never);
    const { watchdog } = setup(probe, true);
    const first = watchdog.tick();
    await watchdog.tick(); // returns at once: the first probe is still running
    expect(probe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(100);
    await first;
    await hangingTick(watchdog.tick);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it("starts one watchdog per process and probes the shared pool on the interval", async () => {
    const client = vi.fn(async () => [{ "?column?": 1 }]);
    const options = { intervalMs: 1000, exit: vi.fn(), checkFreshConnection: async () => true };
    const first = startPoolWatchdog(client as unknown as PoolProbeClient, "postgres://x", options);
    const second = startPoolWatchdog(client as unknown as PoolProbeClient, "postgres://x", options);
    expect(first).not.toBeNull();
    expect(second).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(client).toHaveBeenCalledTimes(1);
    expect((client.mock.calls[0] as unknown[])[0]).toEqual(["select 1"]);
    first?.stop();
  });
});
