/**
 * Salaries and admin notes of the sales team (ROADMAP.md F-202d, 0247). The only code
 * that touches `sales_plan_private`, `sales_template_private` and `sales_plan_history`; only Admin imports it.
 *
 * Each function checks the admin and `sales.compensation` itself, a write in its own
 * transaction. Amounts are integer piastres. No value ever goes into an error, a log or
 * the audit log: reasons are typed by people, who write amounts in them, so they stay here.
 */
import { and, asc, db, desc, eq, gt, inArray, lte, salesMembers, salesPlanPrivate, salesPlanVersions, salesTemplatePrivate, salesTemplates, sql } from "@workspace/db";
import { z } from "zod";
import { decimalToPiastres, piastresToDecimal } from "../../admin/admin.lib";
import { writeAdminAudit } from "../../admin/guard.server";
import {
  assertSalesAdmin,
  hasGrant,
  lockTeam,
  parseInput,
  salesChange,
  SalesError,
  withoutValues,
  type Queryable,
  type Result,
  type Tx,
} from "../access.server";
import { closedMonths } from "../closed-months.server";
import { cairoMonth, monthBounds } from "../month.lib";
import { assertNotOwn, lockMember, planSchema, savePlanIn, type SavedPlan } from "../plans.server";
import { MAX_SALES_AMOUNT_PIASTRES } from "../rules.lib";

const salarySchema = z.number().int().min(0).max(MAX_SALES_AMOUNT_PIASTRES).nullable();
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => value || null);
const payShape = {
  /** Null: not set, which isn't 0. A month can't close without one. */
  salary: salarySchema,
  notes: text(2000),
  reason: text(500),
};
const paySchema = z.strictObject(payShape);
export type PayInput = z.input<typeof paySchema>;

const toPiastres = (value: string | null | undefined): number | null => (value == null ? null : decimalToPiastres(value));
const toDecimal = (piastres: number | null): string | null => (piastres === null ? null : piastresToDecimal(piastres));

/** Runs with a transaction's or the pool's connection and lets only refusals and codes out. */
async function guarded<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw withoutValues(error);
  }
}

async function mayReadPay(actorId: string): Promise<boolean> {
  return z.uuid().safeParse(actorId).success && hasGrant(db, actorId, "sales.compensation");
}

/** A wrong id is an error, not "no salary set". */
async function assertExists(table: typeof salesMembers | typeof salesTemplates, id: string): Promise<void> {
  const [row] = await db.select({ id: table.id }).from(table).where(eq(table.id, id));
  if (!row) throw new SalesError("not_found");
}

/**
 * A person's pay: null when the admin may not see it, and `salary: null` when it isn't
 * set. With a month, the pay in force then; without one, that of their newest plan.
 */
export async function getPay(actorId: string, memberId: string, month?: string): Promise<{ salary: number | null; notes: string | null } | null> {
  if (month !== undefined) monthBounds(month); // Refuses anything but a month.
  return guarded(async () => {
    if (!(await mayReadPay(actorId))) return null;
    const [row] = await db
      .select({ salary: salesPlanPrivate.monthlySalary, notes: salesPlanPrivate.notes })
      .from(salesPlanVersions)
      .leftJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id))
      .where(and(eq(salesPlanVersions.memberId, memberId), month === undefined ? undefined : lte(salesPlanVersions.effectiveMonth, month)))
      .orderBy(desc(salesPlanVersions.effectiveMonth))
      .limit(1);
    if (!row) await assertExists(salesMembers, memberId);
    return { salary: toPiastres(row?.salary), notes: row?.notes ?? null };
  });
}

/** The fixed words of the audit row of a new salary. `getPersonPay` finds who last set it by them. */
export const SALARY_AUDIT = { changed: "Salary changed", template: "Template salary applied" } as const;

/**
 * Keeps these plans as they are, before their pay is replaced. Saving the rules does the
 * same through a trigger (0247), since that code may not name the pay; whichever is first
 * in a transaction counts, so one change leaves one record.
 */
const keepHistory = (tx: Tx, actorId: string, versionIds: string[]) =>
  tx
    .select({ kept: sql`public.sales_plan_keep_history(${salesPlanVersions.id}, ${actorId}::uuid)` })
    .from(salesPlanVersions)
    .where(inArray(salesPlanVersions.id, versionIds));

/** The months whose salary changed, the version's own first. Empty when the salary stayed. */
export type SalaryChange = { salaryMonths: string[] };

/**
 * A later version starts with a copy of the salary, so a raise would silently end there:
 * the versions right after this one that still hold the old salary (or still none) get the
 * new one. It stops at the first that differs, which somebody set on purpose, and at a
 * final month. Notes stay. Answers the months.
 */
async function carrySalary(
  tx: Tx,
  actorId: string,
  version: { memberId: string; month: string },
  { before, salary, closed }: { before: number | null; salary: number | null; closed: ReadonlySet<string> },
): Promise<string[]> {
  const later = await tx
    .select({ id: salesPlanVersions.id, month: salesPlanVersions.effectiveMonth, salary: salesPlanPrivate.monthlySalary })
    .from(salesPlanVersions)
    .innerJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id)) // Always there: a trigger adds it (0247).
    .where(and(eq(salesPlanVersions.memberId, version.memberId), gt(salesPlanVersions.effectiveMonth, version.month)))
    .orderBy(asc(salesPlanVersions.effectiveMonth));
  const end = later.findIndex((next) => toPiastres(next.salary) !== before || closed.has(next.month));
  const same = end === -1 ? later : later.slice(0, end);
  if (same.length > 0) {
    await keepHistory(tx, actorId, same.map((next) => next.id));
    await tx
      .update(salesPlanPrivate)
      .set({ monthlySalary: toDecimal(salary), updatedAt: sql`now()` })
      .where(inArray(salesPlanPrivate.versionId, same.map((next) => next.id)));
  }
  return same.map((next) => next.month);
}

/**
 * Sets the pay of one plan version, in the caller's transaction. Throws `SalesError`: the
 * caller rolls back. A salary that was never set can be filled in for any month; one that
 * is set changes only from the running month on, and for the running month with a reason.
 * The salary, not the notes, goes on to the later versions that still had the old one.
 */
export async function setPay(tx: Tx, actorId: string, versionId: string, input: PayInput): Promise<SalaryChange> {
  return savePay(tx, actorId, versionId, input);
}

/** `setPay`. `auditAs` gives fixed words for the audit row, written then even when nothing changes. */
async function savePay(tx: Tx, actorId: string, versionId: string, input: PayInput, auditAs?: string): Promise<SalaryChange> {
  return guarded(async () => {
    await lockTeam(tx);
    await assertSalesAdmin(tx, actorId, "sales.compensation");
    const { salary, notes, reason } = parseInput(paySchema, input);
    const [version] = await tx
      .select({ memberId: salesPlanVersions.memberId, month: salesPlanVersions.effectiveMonth })
      .from(salesPlanVersions)
      .where(eq(salesPlanVersions.id, versionId));
    if (!version) throw new SalesError("not_found");
    // The person's row is the lock for everything that hangs on it.
    await assertNotOwn(tx, actorId, await lockMember(tx, version.memberId));

    const [saved] = await tx.select().from(salesPlanPrivate).where(eq(salesPlanPrivate.versionId, versionId));
    const before = toPiastres(saved?.monthlySalary);
    const newSalary = salary !== before;
    const closed = await closedMonths(tx, version.memberId);
    if (newSalary && closed.has(version.month)) throw new SalesError("month_closed");
    if (newSalary && before !== null) {
      const running = cairoMonth(new Date());
      if (version.month < running) throw new SalesError("past_month");
      if (version.month === running && reason === null) throw new SalesError("reason_missing");
    }
    const newNotes = notes !== (saved?.notes ?? null);
    const changes = newSalary || newNotes || reason !== null;
    if (!changes && auditAs === undefined) return { salaryMonths: [] };

    if (changes) {
      await keepHistory(tx, actorId, [versionId]);
      const values = { monthlySalary: toDecimal(salary), notes, ...(reason !== null && { changeReason: reason }) };
      await tx
        .insert(salesPlanPrivate)
        .values({ versionId, ...values })
        .onConflictDoUpdate({ target: salesPlanPrivate.versionId, set: { ...values, updatedAt: sql`now()` } });
    }
    const salaryMonths = newSalary ? [version.month, ...(await carrySalary(tx, actorId, version, { before, salary, closed }))] : [];
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "sales_member",
      targetId: version.memberId,
      action: "sales_pay_changed",
      before: {},
      // Not `salaryMonths`: every admin reads this, and a list that ends before a later
      // plan would say that plan has another salary.
      after: { month: version.month },
      reason: auditAs ?? (newSalary ? SALARY_AUDIT.changed : newNotes ? "Private notes changed" : "Private reason saved"),
    });
    return { salaryMonths };
  });
}

const planWithPaySchema = z.strictObject({ ...planSchema.shape, ...payShape });
export type PlanWithPayInput = z.input<typeof planWithPaySchema>;

/**
 * New rules and pay together. The only way to change a plan already running this month,
 * and that needs a reason, which stays with the pay.
 */
export async function savePlanWithPay(actorId: string, input: PlanWithPayInput, q: Queryable = db): Promise<Result<SavedPlan & SalaryChange>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    const { salary, notes, reason, ...plan } = parseInput(planWithPaySchema, input);
    const { hadPlan, ...saved } = await savePlanIn(tx, actorId, plan, true);
    if (hadPlan && saved.month === cairoMonth(new Date()) && reason === null) throw new SalesError("reason_missing");
    return { ...saved, ...(await setPay(tx, actorId, saved.versionId, { salary, notes, reason })) };
  });
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/** A template's salary: null when the admin may not see it, `salary: null` when it isn't set. */
export async function getTemplatePay(actorId: string, templateId: string): Promise<{ salary: number | null } | null> {
  return guarded(async () => {
    if (!(await mayReadPay(actorId))) return null;
    const [row] = await db.select({ salary: salesTemplatePrivate.monthlySalary }).from(salesTemplatePrivate).where(eq(salesTemplatePrivate.templateId, templateId));
    if (!row) await assertExists(salesTemplates, templateId);
    return { salary: toPiastres(row?.salary) };
  });
}

/** Sets a template's salary, in the caller's transaction. Nobody's pay changes. */
export async function setTemplatePay(tx: Tx, actorId: string, templateId: string, salary: number | null): Promise<void> {
  await guarded(async () => {
    await lockTeam(tx);
    await assertSalesAdmin(tx, actorId, "sales.compensation");
    const monthlySalary = toDecimal(parseInput(salarySchema, salary));
    const [template] = await tx.select({ id: salesTemplates.id }).from(salesTemplates).where(eq(salesTemplates.id, templateId));
    if (!template) throw new SalesError("not_found");
    const [saved] = await tx.select().from(salesTemplatePrivate).where(eq(salesTemplatePrivate.templateId, templateId));
    if (saved && toPiastres(saved.monthlySalary) === salary) return;
    await tx
      .insert(salesTemplatePrivate)
      .values({ templateId, monthlySalary })
      .onConflictDoUpdate({ target: salesTemplatePrivate.templateId, set: { monthlySalary, updatedAt: sql`now()` } });
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "sales_template",
      targetId: templateId,
      action: "sales_template_pay_changed",
      before: {},
      after: {},
      reason: "Template salary changed",
    });
  });
}

/**
 * After `applyTemplate`, in the same transaction: gives the new versions the template's
 * salary and keeps their notes. A template with no salary set leaves everybody's. Answers
 * the months changed for each version.
 */
export async function applyTemplatePay(tx: Tx, actorId: string, templateId: string, versionIds: string[]): Promise<({ versionId: string } & SalaryChange)[]> {
  return guarded(async () => {
    await lockTeam(tx);
    await assertSalesAdmin(tx, actorId, "sales.compensation");
    const [template] = await tx.select({ salary: salesTemplatePrivate.monthlySalary }).from(salesTemplatePrivate).where(eq(salesTemplatePrivate.templateId, templateId));
    const salary = toPiastres(template?.salary);
    if (salary === null || versionIds.length === 0) return [];
    const versions = await tx
      .select({ id: salesPlanVersions.id, templateId: salesPlanVersions.templateId, notes: salesPlanPrivate.notes })
      .from(salesPlanVersions)
      .leftJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id))
      .where(inArray(salesPlanVersions.id, versionIds));
    if (versions.length !== new Set(versionIds).size || versions.some((version) => version.templateId !== templateId)) throw new SalesError("not_found");
    const changes = [];
    for (const version of versions) {
      // The same row for everybody, or the log would show who had this salary already.
      const change = await savePay(tx, actorId, version.id, { salary, notes: version.notes, reason: null }, SALARY_AUDIT.template);
      changes.push({ versionId: version.id, ...change });
    }
    return changes;
  });
}

