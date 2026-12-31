/**
 * Work of the sales team inside somebody else's transaction, a sign-up above all
 * (ROADMAP.md F-202d). Server-only.
 */
import { sql } from "@workspace/db";
import type { Queryable, Tx } from "./access.server";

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
