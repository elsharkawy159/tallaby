import { sql } from "@workspace/db";

/** Midnight in Cairo at the start of `day` (`YYYY-MM-DD`); Postgres knows the summer time. */
export const cairoMidnight = (day: string) => sql`((${day}::date)::timestamp AT TIME ZONE 'Africa/Cairo')`;

/** Midnight in Cairo at the end of `day`. */
export const cairoDayEnd = (day: string) => sql`((${day}::date + 1)::timestamp AT TIME ZONE 'Africa/Cairo')`;

/** The rows of a raw `db.execute`. */
export const rowsOf = <T = Record<string, unknown>>(result: unknown): T[] => [...(result as Iterable<T>)];
