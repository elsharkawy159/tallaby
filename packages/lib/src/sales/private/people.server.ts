/**
 * The saves of the Admin pages with pay in them (ROADMAP.md F-202d): each is one
 * transaction, so a person, their plan and their salary are saved together or not at all.
 * The same rules as `./pay.server`: every function checks `sales.compensation` itself.
 */
import { adminAuditLog, and, asc, db, desc, eq, inArray, lte, salesPlanPrivate, salesPlanVersions, salesTemplatePrivate, users, sql } from "@workspace/db";
import { z } from "zod";
import { decimalToPiastres } from "../../admin/admin.lib";
import { isUuid } from "../../admin/saas.lib";
import { hasGrant, must, parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type Tx } from "../access.server";
import { createMember, updateMember, type CreateMemberInput } from "../members.server";
import { assertUnchanged, personPatchSchema } from "../people.server";
import { planSchema, type SavedPlan } from "../plans.server";
import { revisionOf } from "../revision.server";
import { applyTemplate, saveTemplate, type TemplateEffect, type TemplateInput } from "../templates.server";
import { applyTemplatePay, savePlanWithPay, setPay, setTemplatePay, type PayInput, type PlanWithPayInput, type SalaryChange } from "./pay.server";

const toPiastres = (value: string | null): number | null => (value === null ? null : decimalToPiastres(value));

/** The pay an admin saw, as a code: like `revisionOf` a person, and only for who may see pay. */
async function payRevision(q: Queryable, memberIds: string[]): Promise<string> {
  const rows = await q
    .select({ id: salesPlanPrivate.versionId, at: salesPlanPrivate.updatedAt })
    .from(salesPlanPrivate)
    .innerJoin(salesPlanVersions, eq(salesPlanVersions.id, salesPlanPrivate.versionId))
    .where(inArray(salesPlanVersions.memberId, memberIds))
    .orderBy(asc(salesPlanPrivate.versionId));
  return revisionOf(rows.flatMap((row) => [row.id, row.at]));
}

async function assertPayUnchanged(tx: Tx, memberId: string, seen: string): Promise<void> {
  if ((await payRevision(tx, [memberId])) !== seen) throw new SalesError("changed");
}

export type PersonPay = {
  /** The pay of each plan, oldest first; `reason` is why it was last changed. */
  months: { month: string; salary: number | null; notes: string | null; reason: string | null }[];
  /** Who last set the salary. Null: nobody yet. */
  last: { at: string; by: string | null } | null;
  revision: string;
};

/** Null when the admin may not see pay. */
export async function getPersonPay(actorId: string, memberId: string): Promise<PersonPay | null> {
  try {
    if (!isUuid(actorId) || !isUuid(memberId) || !(await hasGrant(db, actorId, "sales.compensation"))) return null;
    const revision = await payRevision(db, [memberId]);
    const months = await db
      .select({ month: salesPlanVersions.effectiveMonth, salary: salesPlanPrivate.monthlySalary, notes: salesPlanPrivate.notes, reason: salesPlanPrivate.changeReason })
      .from(salesPlanVersions)
      .leftJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id))
      .where(eq(salesPlanVersions.memberId, memberId))
      .orderBy(asc(salesPlanVersions.effectiveMonth));
    const [last] = await db
      .select({ at: adminAuditLog.createdAt, by: sql<string | null>`coalesce(nullif(${users.fullName}, ''), ${users.email})` })
      .from(adminAuditLog)
      .leftJoin(users, eq(users.id, adminAuditLog.actorId))
      .where(
        and(
          eq(adminAuditLog.action, "sales_pay_changed"),
          eq(adminAuditLog.targetType, "sales_member"),
          eq(adminAuditLog.targetId, memberId),
          inArray(adminAuditLog.reason, ["Salary changed", "Template salary applied"]),
        ),
      )
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(1);
    return { months: months.map((row) => ({ ...row, salary: toPiastres(row.salary) })), last: last ?? null, revision };
  } catch (error) {
    throw withoutValues(error);
  }
}

/** A new person with their plan and salary. */
export async function createMemberWithPay(
  actorId: string,
  input: CreateMemberInput,
  pay: Pick<PayInput, "salary" | "notes">,
  q: Queryable = db,
): Promise<Result<{ memberId: string }>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    const { memberId, versionId } = must(await createMember(actorId, input, tx));
    // Pay hangs on a plan.
    if (versionId === null) throw new SalesError("invalid", ["plan"]);
    await setPay(tx, actorId, versionId, { ...pay, reason: null });
    return { memberId };
  });
}

const savePersonSchema = z.strictObject({
  memberId: z.uuid(),
  revision: z.string().max(64),
  payRevision: z.string().max(64),
  person: personPatchSchema.optional(),
  plan: z.looseObject(planSchema.omit({ memberId: true }).shape),
});
export type SavePersonWithPayInput = Omit<z.input<typeof savePersonSchema>, "plan"> & { plan: Omit<PlanWithPayInput, "memberId"> };

/** Details, bonus rules and salary of one person together. `salaryMonths`: the months whose salary changed. */
export async function savePersonWithPay(actorId: string, input: SavePersonWithPayInput, q: Queryable = db): Promise<Result<Omit<SavedPlan, "versionId"> & SalaryChange>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    const { memberId, revision, payRevision: paySeen, person } = parseInput(savePersonSchema, input);
    await assertUnchanged(tx, memberId, revision);
    await assertPayUnchanged(tx, memberId, paySeen);
    const { month, laterMonths, salaryMonths } = must(await savePlanWithPay(actorId, { ...input.plan, memberId }, tx));
    if (person) must(await updateMember(actorId, { memberId, ...person }, tx));
    return { month, laterMonths, salaryMonths };
  });
}

const personPaySchema = z.strictObject({ memberId: z.uuid(), payRevision: z.string().max(64), month: z.string(), salary: z.unknown(), reason: z.unknown() });

/** The salary of a plan that is already saved: a past one that was never set, above all. Its notes stay. */
export async function setPersonPay(
  actorId: string,
  input: { memberId: string; payRevision: string; month: string } & Pick<PayInput, "salary" | "reason">,
  q: Queryable = db,
): Promise<Result<SalaryChange>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    const { memberId, payRevision: seen, month } = parseInput(personPaySchema, input);
    await assertPayUnchanged(tx, memberId, seen);
    const [version] = await tx
      .select({ id: salesPlanVersions.id, notes: salesPlanPrivate.notes })
      .from(salesPlanVersions)
      .leftJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id))
      .where(and(eq(salesPlanVersions.memberId, memberId), eq(salesPlanVersions.effectiveMonth, month)));
    if (!version) throw new SalesError("not_found");
    return setPay(tx, actorId, version.id, { salary: input.salary, notes: version.notes, reason: input.reason });
  });
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

const templatePayRevision = (row: { salary: string | null; at: string } | undefined) => revisionOf(row ? [row.at] : []);
const templatePayRows = (q: Queryable) =>
  q.select({ id: salesTemplatePrivate.templateId, salary: salesTemplatePrivate.monthlySalary, at: salesTemplatePrivate.updatedAt }).from(salesTemplatePrivate);

export type TemplatePay = { salary: number | null; revision: string };

/** The salary of every template that has one saved, by id; null when the admin may not see pay. */
export async function listTemplatePay(actorId: string): Promise<Record<string, TemplatePay> | null> {
  try {
    if (!isUuid(actorId) || !(await hasGrant(db, actorId, "sales.compensation"))) return null;
    return Object.fromEntries((await templatePayRows(db)).map((row) => [row.id, { salary: toPiastres(row.salary), revision: templatePayRevision(row) }]));
  } catch (error) {
    throw withoutValues(error);
  }
}

/** A template and its salary. `pay.revision`: the pay the admin saw, for one that exists. */
export async function saveTemplateWithPay(
  actorId: string,
  input: TemplateInput,
  pay: { salary: number | null; revision?: string },
  q: Queryable = db,
): Promise<Result<{ templateId: string }>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    if (input.id !== undefined && pay.revision !== undefined && isUuid(input.id)) {
      const [saved] = await templatePayRows(tx).where(eq(salesTemplatePrivate.templateId, input.id));
      if (templatePayRevision(saved) !== pay.revision) throw new SalesError("changed");
    }
    const { templateId } = must(await saveTemplate(actorId, input, tx));
    await setTemplatePay(tx, actorId, templateId, pay.salary);
    return { templateId };
  });
}

export type TemplateEffectWithPay = TemplateEffect & {
  /** The salary in force for that month until now, and after. Null: not set. */
  salaryBefore: number | null;
  salaryAfter: number | null;
} & SalaryChange;

/** Carries the answer of a preview out of the transaction it undoes. */
class PreviewDone extends Error {
  constructor(readonly answer: { people: TemplateEffectWithPay[]; revision: string }) {
    super("preview");
  }
}

/**
 * `applyTemplate` with the template's salary. A preview does everything and undoes it, so
 * it shows exactly what applying will do, down to the later months a new salary reaches.
 */
export async function applyTemplateWithPay(
  actorId: string,
  templateId: string,
  memberIds: string[],
  month: string,
  { preview = false, revision }: { preview?: boolean; revision?: string } = {},
  q: Queryable = db,
): Promise<Result<{ people: TemplateEffectWithPay[]; revision: string }>> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    try {
      return await tx.transaction(async (inner) => {
        const before = await salariesIn(inner, memberIds, month);
        const [template] = isUuid(templateId) ? await templatePayRows(inner).where(eq(salesTemplatePrivate.templateId, templateId)) : [];
        const paySeen = revisionOf([await payRevision(inner, memberIds.filter(isUuid)), templatePayRevision(template)]);
        const [plainSeen, payGiven] = revision?.split(":") ?? [];
        if (revision !== undefined && payGiven !== paySeen) throw new SalesError("changed");

        const applied = must(await applyTemplate(actorId, templateId, memberIds, month, { revision: plainSeen }, inner));
        const versionIds = applied.people.flatMap((person) => person.versionId ?? []);
        const changes = new Map((await applyTemplatePay(inner, actorId, templateId, versionIds)).map((change) => [change.versionId, change.salaryMonths]));
        const after = await salariesIn(inner, memberIds, month);
        const people = applied.people.map((person) => ({
          ...person,
          versionId: preview ? null : person.versionId,
          salaryBefore: before.get(person.memberId) ?? null,
          salaryAfter: after.get(person.memberId) ?? null,
          salaryMonths: (person.versionId && changes.get(person.versionId)) || [],
        }));
        const answer = { people, revision: `${applied.revision}:${paySeen}` };
        if (preview) throw new PreviewDone(answer);
        return answer;
      });
    } catch (error) {
      if (error instanceof PreviewDone) return error.answer;
      throw error;
    }
  });
}

/** Each person's salary in force for a month. */
async function salariesIn(tx: Tx, memberIds: string[], month: string): Promise<Map<string, number | null>> {
  const ids = memberIds.filter(isUuid);
  const rows = await tx
    .selectDistinctOn([salesPlanVersions.memberId], { memberId: salesPlanVersions.memberId, salary: salesPlanPrivate.monthlySalary })
    .from(salesPlanVersions)
    .leftJoin(salesPlanPrivate, eq(salesPlanPrivate.versionId, salesPlanVersions.id))
    .where(and(inArray(salesPlanVersions.memberId, ids), lte(salesPlanVersions.effectiveMonth, month)))
    .orderBy(salesPlanVersions.memberId, desc(salesPlanVersions.effectiveMonth));
  return new Map(rows.map((row) => [row.memberId, toPiastres(row.salary)]));
}
