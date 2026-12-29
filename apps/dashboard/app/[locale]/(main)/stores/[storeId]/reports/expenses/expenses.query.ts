import { and, count, db, desc, eq, gte, lte, sql, storeExpenses, stores } from "@workspace/db";
import { addDays, cairoToday } from "@/lib/analytics/cairo-days.lib";
import type { ExpenseCategory, ExpenseInput, ExpenseView } from "./expenses.dto";

/**
 * A store's expenses (0235, ROADMAP.md F-197). Server-only: the table is private. Callers pass the
 * session seller's id and a store they checked (CLAUDE.md rule 5); every statement filters by both.
 * Not cached: a seller sees what they just typed. Money is integer piastres, one currency at a time.
 */
type StoreRef = { sellerId: string; storeId: string };
type Days = { start: string; end: string };

const mine = ({ sellerId, storeId }: StoreRef) => and(eq(storeExpenses.sellerId, sellerId), eq(storeExpenses.storeId, storeId));
const within = ({ start, end }: Days) => and(gte(storeExpenses.spentOn, start), lte(storeExpenses.spentOn, end));
const sumPiastres = sql<string>`coalesce(sum((${storeExpenses.amount} * 100)::bigint), 0)::text`;

export const EXPENSES_PAGE = 25;

export async function listExpenses(ref: StoreRef, days: Days, page: number): Promise<{ rows: ExpenseView[]; total: number }> {
  const where = and(mine(ref), within(days));
  const load = (n: number) =>
    db
      .select({
        id: storeExpenses.id,
        amount: storeExpenses.amount,
        currency: storeExpenses.currency,
        spentOn: storeExpenses.spentOn,
        category: storeExpenses.category,
        note: storeExpenses.note,
      })
      .from(storeExpenses)
      .where(where)
      .orderBy(desc(storeExpenses.spentOn), desc(storeExpenses.createdAt), storeExpenses.id)
      .limit(EXPENSES_PAGE)
      .offset((n - 1) * EXPENSES_PAGE);
  const [found, [counted]] = await Promise.all([load(page), db.select({ n: count() }).from(storeExpenses).where(where)]);
  const total = counted?.n ?? 0;
  // A page past the end (its last expense was just deleted) shows the first one.
  const rows = found.length === 0 && total > 0 ? await load(1) : found;
  return { rows: rows.map((row) => ({ ...row, amount: Number(row.amount) })), total };
}

export type CategoryTotal = { category: ExpenseCategory; piastres: number };

/** The period's expenses in one currency by category, biggest first. */
export async function expensesByCategory(ref: StoreRef, days: Days, currency: string): Promise<CategoryTotal[]> {
  const rows = await db
    .select({ category: storeExpenses.category, piastres: sumPiastres })
    .from(storeExpenses)
    .where(and(mine(ref), within(days), eq(storeExpenses.currency, currency)))
    .groupBy(storeExpenses.category);
  return rows.map((r) => ({ category: r.category, piastres: Number(r.piastres) })).sort((a, b) => b.piastres - a.piastres);
}

/**
 * What was spent in the period in one currency, to take off a profit. `storeId` null: every store
 * of the seller (the home's "All stores").
 */
export async function sumExpenses({ sellerId, storeId }: { sellerId: string; storeId: string | null }, days: Days, currency: string): Promise<number> {
  const [row] = await db
    .select({ piastres: sumPiastres })
    .from(storeExpenses)
    .where(and(eq(storeExpenses.sellerId, sellerId), storeId ? eq(storeExpenses.storeId, storeId) : undefined, within(days), eq(storeExpenses.currency, currency)));
  return Number(row?.piastres ?? 0);
}

export const EXPENSE_MONTHS = 6;
export type MonthTotal = { month: string; piastres: number };

/** The last months in one currency, newest first, months with nothing included ("2026-12" is this month). */
export async function monthlyExpenses(ref: StoreRef, currency: string, today: string = cairoToday()): Promise<MonthTotal[]> {
  const months: string[] = [];
  for (let first = `${today.slice(0, 7)}-01`; months.length < EXPENSE_MONTHS; first = `${addDays(first, -1).slice(0, 7)}-01`) months.push(first.slice(0, 7));
  const month = sql<string>`to_char(${storeExpenses.spentOn}, 'YYYY-MM')`;
  const rows = await db
    .select({ month, piastres: sumPiastres })
    .from(storeExpenses)
    .where(and(mine(ref), gte(storeExpenses.spentOn, `${months.at(-1)}-01`), eq(storeExpenses.currency, currency)))
    .groupBy(month);
  const byMonth = new Map(rows.map((r) => [r.month, Number(r.piastres)]));
  return months.map((m) => ({ month: m, piastres: byMonth.get(m) ?? 0 }));
}

const toColumns = (input: ExpenseInput) => ({
  amount: input.amount.toFixed(2),
  spentOn: input.spentOn,
  category: input.category,
  note: input.note,
});

/** False when the store isn't this seller's. */
export async function addExpense(ref: StoreRef, input: ExpenseInput, currency: string): Promise<boolean> {
  const [store] = await db.select({ id: stores.id }).from(stores).where(and(eq(stores.id, ref.storeId), eq(stores.sellerId, ref.sellerId))).limit(1);
  if (!store) return false;
  await db.insert(storeExpenses).values({ ...ref, ...toColumns(input), currency });
  return true;
}

/** Keeps the currency it was saved in. False when it isn't one of this store's expenses. */
export async function updateExpense(ref: StoreRef, id: string, input: ExpenseInput): Promise<boolean> {
  const rows = await db
    .update(storeExpenses)
    .set({ ...toColumns(input), updatedAt: sql`now()` })
    .where(and(eq(storeExpenses.id, id), mine(ref)))
    .returning({ id: storeExpenses.id });
  return rows.length > 0;
}

export async function deleteExpense(ref: StoreRef, id: string): Promise<boolean> {
  const rows = await db.delete(storeExpenses).where(and(eq(storeExpenses.id, id), mine(ref))).returning({ id: storeExpenses.id });
  return rows.length > 0;
}
