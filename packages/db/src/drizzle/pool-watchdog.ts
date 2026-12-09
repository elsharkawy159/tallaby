import postgres from "postgres";

/**
 * Self-healing watchdog for the shared postgres-js pool (incident 2026-12-09).
 *
 * Under Supabase's transaction pooler the postgres-js queue can stop draining
 * (see the pool comment in `database.ts`): every query then waits forever while
 * the database itself is healthy, and only a restart fixes it. Every 30 s this
 * runs `select 1` through the shared pool. After 3 failed probes in a row it
 * opens one short-lived separate connection: if that works, the pool is wedged,
 * so the process exits and Docker's restart policy starts a fresh container. If
 * the fresh connection fails too, the database or pooler is down, a restart
 * would not help, and the watchdog keeps probing.
 *
 * Cost: one `select 1` per 30 s per process. It logs only errors, never the
 * connection string.
 */

export type PoolProbeClient = (
  strings: TemplateStringsArray,
  ...values: never[]
) => PromiseLike<unknown>;

export type PoolWatchdogLogger = {
  error: (message: string) => void;
  warn: (message: string) => void;
};

export type PoolWatchdogOptions = {
  /** Time between probes. Default 30 s. */
  intervalMs?: number;
  /** A probe (pool or fresh connection) that takes longer fails. Default 10 s. */
  probeTimeoutMs?: number;
  /** Consecutive failed pool probes before the fresh-connection check. Default 3. */
  failureThreshold?: number;
  /** Called when the pool is wedged. Default `process.exit`. */
  exit?: (code: number) => void;
  /** Resolves true when a brand-new connection can run `select 1`. */
  checkFreshConnection?: () => Promise<boolean>;
  logger?: PoolWatchdogLogger;
};

export type PoolWatchdog = {
  /** One probe cycle. Skipped (resolves at once) while the previous one runs. */
  tick: () => Promise<void>;
  start: () => void;
  stop: () => void;
};

export const POOL_WATCHDOG_DEFAULTS = {
  intervalMs: 30_000,
  probeTimeoutMs: 10_000,
  failureThreshold: 3,
} as const;

const STARTED_FLAG = Symbol.for("tallaby.db.poolWatchdog.started");

/** Resolves true if `run` settles successfully within `timeoutMs`, else false. */
export async function succeedsWithin(
  run: () => PromiseLike<unknown>,
  timeoutMs: number,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
    (timer as { unref?: () => void }).unref?.();
  });
  try {
    return await Promise.race([
      Promise.resolve()
        .then(run)
        .then(
          () => true,
          () => false,
        ),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Next consecutive-failure count after a probe. */
export function nextFailureCount(failures: number, ok: boolean): number {
  return ok ? 0 : failures + 1;
}

/** Opens one short-lived connection (not the pool) and runs `select 1`. */
export async function checkFreshConnection(
  connectionString: string,
  timeoutMs: number = POOL_WATCHDOG_DEFAULTS.probeTimeoutMs,
): Promise<boolean> {
  const sql = postgres(connectionString, {
    max: 1,
    connect_timeout: 10,
    idle_timeout: 1,
    prepare: false,
    fetch_types: false,
    onnotice: () => {},
  });
  try {
    return await succeedsWithin(() => sql`select 1`, timeoutMs);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}

/** The watchdog itself, with no process-wide guard (used directly by tests). */
export function createPoolWatchdog(
  probe: () => PromiseLike<unknown>,
  options: PoolWatchdogOptions & {
    checkFreshConnection: () => Promise<boolean>;
  },
): PoolWatchdog {
  const intervalMs = options.intervalMs ?? POOL_WATCHDOG_DEFAULTS.intervalMs;
  const probeTimeoutMs =
    options.probeTimeoutMs ?? POOL_WATCHDOG_DEFAULTS.probeTimeoutMs;
  const failureThreshold =
    options.failureThreshold ?? POOL_WATCHDOG_DEFAULTS.failureThreshold;
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const logger = options.logger ?? console;

  let failures = 0;
  let running = false;
  let warnedThisStreak = false;
  let interval: ReturnType<typeof setInterval> | undefined;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const ok = await succeedsWithin(probe, probeTimeoutMs);
      failures = nextFailureCount(failures, ok);
      if (ok) {
        warnedThisStreak = false;
        return;
      }
      if (failures < failureThreshold) return;

      if (await options.checkFreshConnection()) {
        logger.error(
          `[db-watchdog] pool wedged: ${failures} failed probes, fresh connection ok; exiting so the container restarts`,
        );
        exit(1);
        return;
      }
      if (!warnedThisStreak) {
        warnedThisStreak = true;
        logger.warn(
          `[db-watchdog] ${failures} failed pool probes and a fresh connection failed too: database or pooler looks down; not restarting, still probing`,
        );
      }
    } finally {
      running = false;
    }
  };

  return {
    tick,
    start() {
      if (interval) return;
      interval = setInterval(() => void tick(), intervalMs);
      (interval as { unref?: () => void }).unref?.();
    },
    stop() {
      if (interval) clearInterval(interval);
      interval = undefined;
    },
  };
}

/**
 * Starts the watchdog on the shared pool `client`, once per process (a
 * `globalThis` flag survives HMR and duplicate module instances). Returns the
 * watchdog it started, or null when one was already running.
 */
export function startPoolWatchdog(
  client: PoolProbeClient,
  connectionString: string,
  options: PoolWatchdogOptions = {},
): PoolWatchdog | null {
  const flags = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (flags[STARTED_FLAG]) return null;
  flags[STARTED_FLAG] = true;

  const probeTimeoutMs =
    options.probeTimeoutMs ?? POOL_WATCHDOG_DEFAULTS.probeTimeoutMs;
  const watchdog = createPoolWatchdog(() => client`select 1`, {
    ...options,
    checkFreshConnection:
      options.checkFreshConnection ??
      (() => checkFreshConnection(connectionString, probeTimeoutMs)),
  });
  watchdog.start();
  return watchdog;
}

/** Test helper: forget that a watchdog was started in this process. */
export function resetPoolWatchdogFlagForTests(): void {
  const flags = globalThis as unknown as Record<symbol, boolean | undefined>;
  delete flags[STARTED_FLAG];
}
