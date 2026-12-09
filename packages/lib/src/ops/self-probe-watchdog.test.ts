import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchWithHostHeader,
  nextFailureCount,
  probeOnce,
  resolveSelfProbeOptions,
  startSelfProbeWatchdog,
  type SelfProbeHandle,
  type SelfProbeOptions,
} from "./self-probe-watchdog";

const TIMEOUT = 1_000;
const INTERVAL = 5_000;
const START = 10_000;

/** A fetch that never answers (ignores its abort signal on purpose). */
const hangingFetch = (() => new Promise<Response>(() => {})) as unknown as typeof fetch;
const okFetch = (status: number) => (async () => new Response("ok", { status })) as unknown as typeof fetch;
/** Sends headers, then a body that never ends. */
const headersThenHangFetch = (async () =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<html>"));
      },
    }),
    { status: 200 },
  )) as unknown as typeof fetch;
const refusedFetch = (async () => {
  throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
}) as unknown as typeof fetch;

let handle: SelfProbeHandle | null = null;

function start(overrides: Partial<SelfProbeOptions>) {
  const exit = vi.fn();
  const logger = { error: vi.fn() };
  handle = startSelfProbeWatchdog({
    port: 4321,
    startDelayMs: START,
    intervalMs: INTERVAL,
    timeoutMs: TIMEOUT,
    failureThreshold: 3,
    exit,
    logger,
    ...overrides,
  });
  return { exit, logger };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  handle?.stop();
  handle = null;
  vi.useRealTimers();
});

describe("resolveSelfProbeOptions", () => {
  it("defaults to /roadmap on 127.0.0.1, 120 s delay, 60 s interval, 15 s timeout, 3 failures", () => {
    const o = resolveSelfProbeOptions({ port: 3000 });
    expect(o.url).toBe("http://127.0.0.1:3000/roadmap");
    expect([o.startDelayMs, o.intervalMs, o.timeoutMs, o.failureThreshold]).toEqual([120_000, 60_000, 15_000, 3]);
  });
});

describe("nextFailureCount", () => {
  it("resets on an answer and counts misses", () => {
    expect(nextFailureCount(2, true)).toBe(0);
    expect(nextFailureCount(2, false)).toBe(3);
  });
});

describe("probeOnce", () => {
  it.each([200, 302, 404, 500, 503])("treats a complete %i response as alive", async (status) => {
    await expect(probeOnce("http://x", okFetch(status), TIMEOUT)).resolves.toBe(true);
  });

  it("sends the probe headers, manual redirects and no-store", async () => {
    const fetchImpl = vi.fn(okFetch(200));
    await probeOnce("http://127.0.0.1:1/roadmap", fetchImpl as unknown as typeof fetch, TIMEOUT);
    const init = fetchImpl.mock.calls[0]![1] as RequestInit;
    expect(init.headers).toEqual({ "user-agent": "tallaby-self-probe", "x-self-probe": "1" });
    expect(init.redirect).toBe("manual");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("fails on a request that never answers", async () => {
    const result = probeOnce("http://x", hangingFetch, TIMEOUT);
    await vi.advanceTimersByTimeAsync(TIMEOUT);
    await expect(result).resolves.toBe(false);
  });

  it("fails when headers arrive but the body never finishes", async () => {
    const result = probeOnce("http://x", headersThenHangFetch, TIMEOUT);
    await vi.advanceTimersByTimeAsync(TIMEOUT);
    await expect(result).resolves.toBe(false);
  });

  it("fails on a connection error", async () => {
    await expect(probeOnce("http://x", refusedFetch, TIMEOUT)).resolves.toBe(false);
  });
});

describe("startSelfProbeWatchdog", () => {
  it("waits for the start delay before the first probe", async () => {
    const fetchImpl = vi.fn(okFetch(200));
    start({ fetchImpl: fetchImpl as unknown as typeof fetch });
    await vi.advanceTimersByTimeAsync(START - 1);
    expect(fetchImpl).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]![0]).toBe("http://127.0.0.1:4321/roadmap");
    await vi.advanceTimersByTimeAsync(INTERVAL);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("exits once after 3 timeouts in a row and logs one line", async () => {
    const { exit, logger } = start({ fetchImpl: hangingFetch });
    await vi.advanceTimersByTimeAsync(START + INTERVAL * 2 + TIMEOUT);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith(
      "[self-probe] /roadmap did not answer 3 times in a row; exiting so the container restarts",
    );
    await vi.advanceTimersByTimeAsync(INTERVAL * 5);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("counts a connection error and a hanging body as failures", async () => {
    const fetches = [refusedFetch, headersThenHangFetch, refusedFetch];
    let i = 0;
    const fetchImpl = ((...args: Parameters<typeof fetch>) => fetches[i++ % fetches.length]!(...args)) as typeof fetch;
    const { exit } = start({ fetchImpl });
    await vi.advanceTimersByTimeAsync(START + INTERVAL * 2 + TIMEOUT);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("any answer, even a 500, resets the failure count", async () => {
    const fetches = [hangingFetch, hangingFetch, okFetch(500), hangingFetch, hangingFetch];
    let i = 0;
    const fetchImpl = ((...args: Parameters<typeof fetch>) => fetches[Math.min(i++, fetches.length - 1)]!(...args)) as typeof fetch;
    const { exit, logger } = start({ fetchImpl });
    await vi.advanceTimersByTimeAsync(START + INTERVAL * 4 + TIMEOUT);
    expect(i).toBe(5);
    expect(exit).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("never runs two probes at once", async () => {
    const fetchImpl = vi.fn(hangingFetch);
    // The interval is shorter than the timeout, so ticks land while a probe runs.
    start({ fetchImpl: fetchImpl as unknown as typeof fetch, intervalMs: 300, timeoutMs: 1_000, failureThreshold: 100 });
    await vi.advanceTimersByTimeAsync(START);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(900);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(await handle!.probeNow()).toBeNull();
    await vi.advanceTimersByTimeAsync(300);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("starts only once per process", async () => {
    const fetchImpl = vi.fn(okFetch(200));
    start({ fetchImpl: fetchImpl as unknown as typeof fetch });
    const second = startSelfProbeWatchdog({ fetchImpl: fetchImpl as unknown as typeof fetch, startDelayMs: START, port: 4321 });
    expect(second).toBeNull();
    await vi.advanceTimersByTimeAsync(START);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("fetchWithHostHeader (storefront: the store comes from the Host header)", () => {
  let server: Server | undefined;
  // Real sockets and a real timeout here, not the file's fake timers.
  beforeEach(() => {
    vi.useRealTimers();
  });
  afterEach(async () => {
    server?.closeAllConnections();
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    server = undefined;
  });

  async function listen(handler: Parameters<typeof createServer>[1]): Promise<string> {
    server = createServer(handler);
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", () => resolve()));
    return `http://127.0.0.1:${(server!.address() as AddressInfo).port}/`;
  }

  it("sends the given Host header and the probe headers, and counts the answer as alive", async () => {
    const seen: Record<string, string | undefined> = {};
    const url = await listen((req, res) => {
      seen.host = req.headers.host;
      seen.probe = req.headers["x-self-probe"] as string | undefined;
      res.statusCode = 404;
      res.end("not found");
    });
    await expect(probeOnce(url, fetchWithHostHeader("tallabya.tallaby.com"), TIMEOUT)).resolves.toBe(true);
    expect(seen).toEqual({ host: "tallabya.tallaby.com", probe: "1" });
  });

  it("fails on time when the page never finishes", async () => {
    const url = await listen((_req, res) => {
      res.writeHead(200);
      res.write("partial");
    });
    await expect(probeOnce(url, fetchWithHostHeader("tallabya.tallaby.com"), 200)).resolves.toBe(false);
  });

  it("is the default transport when a host is given", () => {
    expect(resolveSelfProbeOptions({ port: 3000 }).host).toBeNull();
    expect(resolveSelfProbeOptions({ port: 3000, host: " shop.example " }).host).toBe("shop.example");
  });
});
