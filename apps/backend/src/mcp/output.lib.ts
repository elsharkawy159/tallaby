import { z } from "zod";

/** How tool results stay short, and how shoppers' words stay data (ROADMAP.md F-29e). Pure. */

/** Control, zero-width, text-direction and "tag" characters: they can hide words from the person reading the chat. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]+/gu;

/** Text a shopper typed: one line, nothing hidden, capped. Undefined when nothing is left. */
export function shopperText(value: string | null | undefined, max = 200): string | undefined {
  const text = (value ?? "").replace(HIDDEN, " ").replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  const chars = [...text];
  return chars.length > max ? `${chars.slice(0, max).join("")}…` : text;
}

/** `T` without null: those fields are left out instead. */
export type Compact<T> = T extends readonly (infer I)[]
  ? Compact<I>[]
  : T extends object
    ? { [K in keyof T as null extends T[K] ? never : undefined extends T[K] ? never : K]: Compact<T[K]> } & {
        [K in keyof T as null extends T[K] ? K : undefined extends T[K] ? K : never]?: Compact<Exclude<T[K], null | undefined>>;
      }
    : T;

/** The same value without its empty (null) fields. */
export function compact<T>(value: T): Compact<T> {
  if (Array.isArray(value)) return value.map((item) => compact(item)) as Compact<T>;
  if (value === null || typeof value !== "object") return value as Compact<T>;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, item]) => (item === null || item === undefined ? [] : [[key, compact(item)]])),
  ) as Compact<T>;
}

/**
 * One `currency` for the page instead of one per row. A row in another
 * currency (the store changed it) keeps its own.
 */
export function pageCurrency<T extends { currency: string }>(rows: readonly T[]) {
  const currency = rows[0]?.currency;
  return {
    currency,
    rows: rows.map(({ currency: own, ...row }) => ({ ...row, ...(own !== currency && { currency: own }) })) as (Omit<T, "currency"> & { currency?: string })[],
  };
}

// ── Schema pieces the tools share ───────────────────────────────────────────

export const DEFAULT_LIMIT = 20;

export const inputs = {
  store: z.guid().describe("id from list_stores."),
  limit: z.number().int().min(1).max(50).default(DEFAULT_LIMIT).describe("Rows, 1 to 50."),
  cursor: z.string().max(1000).optional().describe("nextCursor of the page before, with the same filters."),
  /** Checked by the services; the full ISO pattern would cost every tool list hundreds of characters. */
  time: z.string().max(40),
};

export const outputs = {
  money: z.string().describe('Such as "149.50".'),
  currency: z.string().optional(),
  nextCursor: z.string().nullable().describe("null on the last page."),
};
