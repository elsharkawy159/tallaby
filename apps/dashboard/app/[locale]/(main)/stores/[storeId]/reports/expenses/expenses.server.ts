"use server";

import { z } from "zod";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { expenseSchema, type ExpenseError, type ExpenseResult } from "./expenses.dto";
import { addExpense, deleteExpense, updateExpense } from "./expenses.query";

/**
 * Reports › Expenses (0235, ROADMAP.md F-197). OWNER ONLY: `requireStore` takes only the session
 * seller's own store, so a staff member gets "not found", like a stranger. A paper record for the
 * profit figure: it never moves money.
 */

const limiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });
const idSchema = z.uuid();

const fail = (error: ExpenseError): ExpenseResult => ({ success: false, error });

async function change(
  storeId: string,
  what: string,
  run: (ref: { sellerId: string; storeId: string }) => Promise<boolean | ExpenseError>,
): Promise<ExpenseResult> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!limiter.check(`store-expenses:${seller.sellerId}`)) return fail("rateLimited");
    const done = await run({ sellerId: seller.sellerId, storeId: store.id });
    if (done !== true) return fail(done === false ? "notFound" : done);
    revalidateDashboardPath(`/stores/${store.id}/reports/expenses`);
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    console.error(`[expenses] ${what} failed`, error instanceof Error ? error.name : "unknown");
    return fail("generic");
  }
}

/** The schema's messages are error keys, so the first one is the answer. */
function parse(input: unknown) {
  const parsed = expenseSchema.safeParse(input);
  if (parsed.success) return { data: parsed.data };
  const key = parsed.error.issues[0]?.path[0];
  return { error: (key === "amount" || key === "category" || key === "note" ? key : key === "spentOn" ? "date" : "generic") as ExpenseError };
}

/** Adds an expense, or changes the one with `id`. The currency is the store's, never the client's. */
export async function saveExpenseAction(storeId: string, id: string | null, input: unknown): Promise<ExpenseResult> {
  return change(storeId, "save", async (ref) => {
    const { data, error } = parse(input);
    if (!data) return error;
    if (id !== null) return idSchema.safeParse(id).success ? updateExpense(ref, id, data) : false;
    const currency = (await loadStoreMoney(ref.sellerId))[ref.storeId]?.currency ?? "EGP";
    return addExpense(ref, data, currency);
  });
}

export async function deleteExpenseAction(storeId: string, id: string): Promise<ExpenseResult> {
  return change(storeId, "delete", async (ref) => (idSchema.safeParse(id).success ? deleteExpense(ref, id) : false));
}
