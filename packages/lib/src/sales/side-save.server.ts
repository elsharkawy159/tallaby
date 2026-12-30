/**
 * Work of the sales team inside somebody else's transaction, a sign-up above all
 * (ROADMAP.md F-202d). Server-only.
 */
import { sql } from "@workspace/db";
import type { Queryable, Tx } from "./access.server";

/** How long it may wait for a lock, and how long one query of it may run. */
const LOCK_TIMEOUT = "250ms";
const STATEMENT_TIMEOUT = "2s";

/**
 * Runs `work` in its own savepoint with short limits. Whatever fails undoes only `work`
 * and is thrown for the caller to log; the limits of the transaction around it come back
 * either way (a rollback brings them back by itself).
 */
export async function sideSave<T>(q: Queryable, work: (sp: Tx) => Promise<T>): Promise<T> {
  return q.transaction(async (sp) => {
    const [before] = await sp.execute<{ lock: string; statement: string }>(sql`
      WITH before AS MATERIALIZED (SELECT current_setting('lock_timeout') AS lock, current_setting('statement_timeout') AS statement)
      SELECT lock, statement, set_config('lock_timeout', ${LOCK_TIMEOUT}, true), set_config('statement_timeout', ${STATEMENT_TIMEOUT}, true) FROM before`);
    const result = await work(sp);
    await sp.execute(sql`SELECT set_config('lock_timeout', ${before!.lock}, true), set_config('statement_timeout', ${before!.statement}, true)`);
    return result;
  });
}
