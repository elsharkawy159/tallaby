import { z } from "zod";
import { cairoToday, isValidDay } from "@/lib/analytics/cairo-days.lib";
import { normalizePrice } from "@/lib/utils/product-pricing.lib";

/** What a store spends money on, besides its products (`store_expenses.category`, 0235). */
export const EXPENSE_CATEGORIES = ["ads", "shipping", "packaging", "salaries", "rent", "tools", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** The largest amount `store_expenses.amount` holds, numeric(10,2). */
export const EXPENSE_MAX = 99_999_999.99;
export const EXPENSE_NOTE_MAX = 200;
/** Older than any store: catches a mistyped year. */
export const EXPENSE_FIRST_DAY = "2015-01-01";

/** Each message is a key of `reports.expenses.errors`. */
export const expenseSchema = z.object({
  amount: z.preprocess(
    (value) => (typeof value === "number" && Number.isFinite(value) ? normalizePrice(value) : value),
    z.number("amount").min(0.01, "amount").max(EXPENSE_MAX, "amount"),
  ),
  spentOn: z
    .string("date")
    .refine(isValidDay, "date")
    .refine((day) => day >= EXPENSE_FIRST_DAY && day <= cairoToday(), "date"),
  category: z.enum(EXPENSE_CATEGORIES, "category"),
  note: z
    .string("note")
    .trim()
    .max(EXPENSE_NOTE_MAX, "note")
    .nullish()
    .transform((note) => note || null),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;
export type ExpenseView = ExpenseInput & { id: string; currency: string };

export type ExpenseError = "amount" | "date" | "category" | "note" | "notFound" | "readOnly" | "rateLimited" | "generic";
export type ExpenseResult = { success: true } | { success: false; error: ExpenseError };
