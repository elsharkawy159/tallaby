/**
 * Work of the sales team inside somebody else's transaction, a sign-up above all
 * (ROADMAP.md F-202d). Server-only.
 */
import { and, db, eq, platformSwitches, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { withoutValues, type Queryable, type Tx } from "./access.server";

/** How long it may wait for a lock, and how long one query of it may run. */
const LOCK_TIMEOUT = "250ms";
const STATEMENT_MS = 2000;
/** How long all of it may take: the transaction around it holds its own locks meanwhile. */
const TOTAL_MS = 3000;

/** The code Postgres gives a query it stopped for its time. */
const outOfTime = () => Object.assign(new Error("The side work took too long"), { code: "57014" });

/**
 * Lets no query of this savepoint run past `deadline`: near it, each one first gets the time
 * that is left as its limit. Work that ends early costs no extra query. Every query goes
 * through the session's `prepareQuery`, and the session is this savepoint's own (a savepoint
 * inside it would have another, without this). Returns how to stop.
 */
function keepDeadline(sp: Tx, deadline: number): () => void {
  const { session } = sp._;
  const prepare = session.prepareQuery;
  session.prepareQuery = ((...args: Parameters<typeof prepare>) => {
    const query = prepare.apply(session, args);
    const execute = query.execute.bind(query);
    query.execute = async (...values) => {
      const left = Math.ceil(deadline - performance.now());
      if (left <= 0) throw outOfTime();
      if (left < STATEMENT_MS) {
        const limit = { sql: "SELECT set_config('statement_timeout', $1, true)", params: [`${left}ms`] };
        await prepare.call(session, limit, undefined, undefined, false).execute();
      }
      return execute(...values);
    };
    return query;
  }) as typeof prepare;
  return () => {
    session.prepareQuery = prepare;
  };
}

/** One part of a daily run: what fails is logged, without a value of the query, and the parts after it still run. False: it failed. */
export async function dailyStep(step: string, run: () => Promise<unknown>): Promise<boolean> {
  try {
    await run();
    return true;
  } catch (error) {
    logServerError("sales", "a part of the daily emptying failed", { step }, withoutValues(error));
    return false;
  }
}

/** The rows of `platform_switches` that are on while a daily emptying fails, `changed_at` being since when. Admin › To do reads them. */
export const CLEANUP_FAILED_KEYS = { invites: "sales_cleanup_failed_invites", leads: "sales_cleanup_failed_leads" } as const;

/** Saves whether a daily emptying did all its work: personal data would stay otherwise, and only a log would say so (ruling L-39). Never throws. */
export async function noteCleanup(which: keyof typeof CLEANUP_FAILED_KEYS, done: boolean): Promise<void> {
  const key = CLEANUP_FAILED_KEYS[which];
  try {
    if (done) await db.update(platformSwitches).set({ enabled: false, changedAt: sql`now()` }).where(and(eq(platformSwitches.key, key), platformSwitches.enabled));
    else {
      const failing = { enabled: true, changedAt: sql`now()` };
      // One that failed yesterday too keeps its first day.
      await db.insert(platformSwitches).values({ key, ...failing }).onConflictDoUpdate({ target: platformSwitches.key, set: failing, setWhere: sql`NOT ${platformSwitches.enabled}` });
    }
  } catch (error) {
    logServerError("sales", "whether the daily emptying worked isn't saved", { which, done }, withoutValues(error));
  }
}

/** What a daily repair tries in one run, and how much it reads at a time. */
export const REPAIR_LIMIT = 2000;
export const REPAIR_PAGE = 200;

/**
 * Saves what is missing, page by page, oldest first. One that fails is tried once in a run
 * and then skipped, so rows that always fail don't keep the others waiting. Returns how
 * many it saved.
 */
export async function repairMissing(
  { limit, page }: { limit: number; page: number },
  missing: (skip: string[], count: number) => Promise<Iterable<{ id: string }>>,
  save: (id: string) => Promise<boolean>,
  failed: (id: string, error: unknown) => void,
): Promise<number> {
  const skip: string[] = [];
  let saved = 0;
  while (saved + skip.length < limit) {
    const count = Math.min(page, limit - saved - skip.length);
    const rows = [...(await missing(skip, count))];
    for (const { id } of rows) {
      const done = await save(id).catch((error) => {
        failed(id, error);
        return false;
      });
      if (done) saved++;
      else skip.push(id);
    }
    if (rows.length < count) break;
  }
  return saved;
}

/**
 * Runs `work` in its own savepoint with short limits, for each query and for all of it.
 * Whatever fails undoes only `work` and is thrown for the caller to log; the limits of the
 * transaction around it come back either way (a rollback brings them back by itself).
 */
export async function sideSave<T>(q: Queryable, work: (sp: Tx) => Promise<T>): Promise<T> {
  return q.transaction(async (sp) => {
    const [before] = await sp.execute<{ lock: string; statement: string }>(sql`
      WITH before AS MATERIALIZED (SELECT current_setting('lock_timeout') AS lock, current_setting('statement_timeout') AS statement)
      SELECT lock, statement, set_config('lock_timeout', ${LOCK_TIMEOUT}, true), set_config('statement_timeout', ${`${STATEMENT_MS}ms`}, true) FROM before`);
    const stop = keepDeadline(sp, performance.now() + TOTAL_MS);
    const result = await work(sp);
    stop();
    await sp.execute(sql`SELECT set_config('lock_timeout', ${before!.lock}, true), set_config('statement_timeout', ${before!.statement}, true)`);
    return result;
  });
}
