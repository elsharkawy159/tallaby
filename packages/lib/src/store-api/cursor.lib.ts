import { z } from "zod";
import { StoreApiError } from "./errors.lib";

/**
 * Keyset cursors (ROADMAP.md F-17b): the sort values of the last row sent, so a
 * new order never repeats or skips a row. Opaque to callers. A cursor holds no
 * permission: every page is scoped to the caller's store again. Timestamps keep
 * Postgres's microseconds; a JS Date would round them and lose rows.
 */
const TIMESTAMP = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d{1,6})?)?(Z|[+-]\d\d(:?\d\d)?)$/;

const cursorSchema = z.tuple([z.string(), z.array(z.string().max(200)).min(1).max(3)]);

/** What each part of a list's cursor must look like. */
export type CursorPart = "timestamp" | "uuid" | "text";

const PART: Record<CursorPart, (value: string) => boolean> = {
  timestamp: (value) => TIMESTAMP.test(value) && !Number.isNaN(Date.parse(value)),
  uuid: (value) => z.guid().safeParse(value).success,
  text: (value) => value.length > 0,
};

export function encodeCursor(list: string, values: readonly string[]): string {
  return Buffer.from(JSON.stringify([list, values]), "utf8").toString("base64url");
}

/** The values of a cursor made for `list`; null without one. A foreign, edited or broken cursor is `validation_failed`. */
export function decodeCursor(list: string, parts: readonly CursorPart[], cursor: string | null | undefined): string[] | null {
  if (!cursor) return null;
  try {
    const [from, values] = cursorSchema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    if (from === list && values.length === parts.length && values.every((value, i) => PART[parts[i]!](value))) return values;
  } catch {
    // Reported below like any other cursor that isn't ours.
  }
  throw new StoreApiError("validation_failed", "cursor: use the nextCursor of the previous page, with the same filters.", {
    issues: [{ path: "cursor", message: "invalid" }],
  });
}

/** Splits `limit + 1` rows into one page and the cursor of the next. */
export function pageOf<T>(rows: T[], limit: number, cursorOf: (row: T) => string): { page: T[]; nextCursor: string | null } {
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return { page, nextCursor: rows.length > limit && last ? cursorOf(last) : null };
}
