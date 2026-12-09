/**
 * Self-probe liveness watchdog (incident 2026-12-09, docs/plans/hetzner-migration.md §9).
 *
 * The dashboard twice got into a state where every DB-backed page hung forever
 * while /login and the event loop were fine and the database was idle; the DB
 * pool watchdog did not fire the second time, so the hang may sit outside the
 * pool. This watchdog doesn't care where: it requests one of the app's own
 * DB-backed pages over localhost and exits the process when that page stops
 * answering a few times in a row, so Docker's restart policy restarts it.
 *
 * Apps that pick the tenant from the Host header (the storefront) pass `host`:
 * the probe then goes out through `node:http`, since `fetch` drops a custom
 * Host header.
 *
 * Any complete HTTP response (any status, 3xx/4xx/5xx included) is "alive": a
 * real DB outage makes pages fail fast, not hang, so an outage doesn't cause a
 * restart loop. Only a timeout (no headers, or a body that never finishes) or
 * a connection error counts as a failure.
 */

import { request as httpRequest } from "node:http";

export type SelfProbeLogger = { error: (message: string) => void };

export type SelfProbeOptions = {
  /** Page to request; must be public and read the DB. Default `/roadmap`. */
  path?: string;
  /** Host header to send (a store host on the storefront). Default: none, plain `fetch`. */
  host?: string;
  /** Port of this server. Default `process.env.PORT` or 3000. */
  port?: number | string;
  /** Wait before the first probe so the server is warm. Default 120 s. */
  startDelayMs?: number;
  /** Time between probes. Default 60 s. */
  intervalMs?: number;
  /** Time a probe has to get headers AND the whole body. Default 15 s. */
  timeoutMs?: number;
  /** Consecutive failures before exiting. Default 3. */
  failureThreshold?: number;
  fetchImpl?: typeof fetch;
  exit?: (code: number) => void;
  logger?: SelfProbeLogger;
};

export type ResolvedSelfProbeOptions = Required<Omit<SelfProbeOptions, "port" | "host">> & { url: string; host: string | null };

export type SelfProbeHandle = {
  /** Clears the timers and the once-per-process flag. */
  stop: () => void;
  /** Runs one probe now (skipped while one is running); resolves to its result, or null when skipped. */
  probeNow: () => Promise<boolean | null>;
};

export const SELF_PROBE_HEADERS = { "user-agent": "tallaby-self-probe", "x-self-probe": "1" } as const;

const STARTED = Symbol.for("tallaby.selfProbeWatchdog");

export function resolveSelfProbeOptions(options: SelfProbeOptions = {}): ResolvedSelfProbeOptions {
  const path = options.path ?? "/roadmap";
  const port = options.port ?? process.env.PORT ?? 3000;
  const host = options.host?.trim() || null;
  return {
    path,
    host,
    url: `http://127.0.0.1:${port}${path.startsWith("/") ? path : `/${path}`}`,
    startDelayMs: options.startDelayMs ?? 120_000,
    intervalMs: options.intervalMs ?? 60_000,
    timeoutMs: options.timeoutMs ?? 15_000,
    failureThreshold: Math.max(1, options.failureThreshold ?? 3),
    fetchImpl: options.fetchImpl ?? (host ? fetchWithHostHeader(host) : (input, init) => fetch(input, init)),
    exit: options.exit ?? ((code) => process.exit(code)),
    logger: options.logger ?? console,
  };
}

/**
 * A GET over `node:http` that sends `host` as the Host header, shaped like
 * `fetch` for `probeOnce`. It resolves only after the whole body has arrived
 * (with an empty Response: the probe needs no content) and honours the abort
 * signal. Plain http only: the probe targets 127.0.0.1.
 */
export function fetchWithHostHeader(host: string): typeof fetch {
  return ((input: string | URL | Request, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
      const headers = { ...(init?.headers as Record<string, string> | undefined), host };
      const req = httpRequest(
        { hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: "GET", headers },
        (res) => {
          res.on("data", () => {});
          res.on("end", () => resolve(new Response(null)));
          res.on("error", reject);
        },
      );
      const signal = init?.signal;
      if (signal) {
        if (signal.aborted) req.destroy(new Error("aborted"));
        else signal.addEventListener("abort", () => req.destroy(new Error("aborted")), { once: true });
      }
      req.on("error", reject);
      req.end();
    })) as typeof fetch;
}

/** The failure count after one probe: any answer resets it, a miss adds one. */
export function nextFailureCount(previous: number, alive: boolean): number {
  return alive ? 0 : previous + 1;
}

async function drain(response: Response): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    await response.arrayBuffer();
    return;
  }
  for (;;) {
    const { done } = await reader.read();
    if (done) return;
  }
}

/**
 * One probe: true when a complete response (headers and the whole body) came
 * back within `timeoutMs`, whatever its status; false on a timeout or a
 * connection error. Never throws. The timeout is a plain timer raced against
 * the request (rather than only `AbortSignal.timeout`), so a fetch that ignores
 * its signal still fails on time; the request is aborted either way.
 */
export async function probeOnce(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<boolean> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(false);
    }, timeoutMs);
    (timer as { unref?: () => void }).unref?.();
  });
  const request = (async () => {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: SELF_PROBE_HEADERS,
      redirect: "manual",
      cache: "no-store",
    });
    await drain(response);
    return true as const;
  })().catch(() => false as const);
  try {
    return await Promise.race([request, timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Starts the watchdog once per process; a second call returns null. Healthy
 * probes log nothing; the only log line is the one before exiting.
 */
export function startSelfProbeWatchdog(options: SelfProbeOptions = {}): SelfProbeHandle | null {
  const g = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (g[STARTED]) return null;
  g[STARTED] = true;

  const o = resolveSelfProbeOptions(options);
  let failures = 0;
  let running = false;
  let stopped = false;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    stopped = true;
    clearTimeout(startTimer);
    clearInterval(interval);
    g[STARTED] = false;
  };

  const probeNow = async (): Promise<boolean | null> => {
    if (running || stopped) return null;
    running = true;
    try {
      const alive = await probeOnce(o.url, o.fetchImpl, o.timeoutMs);
      if (stopped) return alive;
      failures = nextFailureCount(failures, alive);
      if (failures >= o.failureThreshold) {
        o.logger.error(
          `[self-probe] ${o.host ?? ""}${o.path} did not answer ${o.failureThreshold} times in a row; exiting so the container restarts`,
        );
        stop();
        o.exit(1);
      }
      return alive;
    } finally {
      running = false;
    }
  };

  startTimer = setTimeout(() => {
    if (stopped) return;
    void probeNow();
    interval = setInterval(() => void probeNow(), o.intervalMs);
    (interval as { unref?: () => void }).unref?.();
  }, o.startDelayMs);
  (startTimer as { unref?: () => void }).unref?.();

  return { stop, probeNow };
}
