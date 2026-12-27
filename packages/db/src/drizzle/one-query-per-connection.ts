import type { Sql } from "postgres";

type Send = (query: string, args: unknown[], options: object) => unknown;

/** postgres-js gives a connection more work only while this answers true. */
const keepConnectionToItself = () => false;

/**
 * Makes postgres-js wait for a connection's answer before it sends that
 * connection anything else.
 *
 * On its own, when every connection is busy, it sends the next query behind one
 * that has no answer yet ("pipelining"). Supabase's pooler in transaction mode
 * (Supavisor before 2.10) gives the database connection to someone else at the
 * first answer. The second query is then lost and never answers, or its values
 * reach another request's statement. Production logs showed all of it: the hung
 * pool of 2026-12-09, `08P01 invalid frontend message type 109`, and `bind message
 * supplies 6 parameters, but prepared statement "" requires 3`.
 * Same reports: supabase/supavisor#1164, porsager/postgres#970 and #1297.
 *
 * `max_pipeline: 0` should do this, but on 3.4.7 it breaks `begin()`. `onexecute` is
 * the library's own hook for the same decision, and `begin()` keeps the one it passes.
 * Drizzle sends everything through `unsafe`. A tagged query (client`...`) isn't covered.
 */
export function oneQueryPerConnection<T extends Sql>(client: T): T {
  const send = client.unsafe as unknown as Send;
  const unsafe = (query: string, args: unknown = [], options: object = {}) =>
    Array.isArray(args)
      ? send(query, args, { onexecute: keepConnectionToItself, ...options })
      : send(query, [], { onexecute: keepConnectionToItself, ...(args as object) });
  client.unsafe = unsafe as unknown as T["unsafe"];
  return client;
}
