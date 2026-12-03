import { z } from "zod";

/** Pieces every operation's schemas share (ROADMAP.md F-17b). The texts feed the OpenAPI file and the AI tools. */

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 50;

/** Every store-api schema sends money as text: no rounding on the way, and no guess about the currency. */
export const moneySchema = z
  .string()
  .regex(/^-?\d+\.\d{2}$/)
  .describe('Amount as a decimal string with two decimals, such as "149.50", in the `currency` next to it.');

export const moneyInputSchema = z
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, 'must be a decimal string such as "149.50"');

export const currencySchema = z.string().length(3).describe("ISO 4217 currency code, such as EGP or SAR. Never assume EGP.");

export const dateTimeSchema = z.string().describe("ISO 8601 date and time in UTC, such as 2026-12-03T09:30:00.000Z.");

const isCalendarDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const cairoDaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a day such as 2026-12-03")
  .refine(isCalendarDay, "is not a day of the calendar");

export const limitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_PAGE_SIZE)
  .default(DEFAULT_PAGE_SIZE)
  .describe(`How many items to return, 1 to ${MAX_PAGE_SIZE}.`);

export const cursorSchema = z
  .string()
  .max(1000)
  .optional()
  .describe("The `nextCursor` of the previous page, sent with the same filters. Leave it out for the first page.");

export const nextCursorSchema = z.string().nullable().describe("Send it as `cursor` to get the next page; null on the last page.");

export const listOf = <S extends z.ZodType>(item: S) =>
  z.object({ data: z.array(item).describe("The items of this page."), nextCursor: nextCursorSchema });
