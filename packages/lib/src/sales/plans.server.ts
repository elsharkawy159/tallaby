/**
 * Bonus plans of the sales team (ROADMAP.md F-202d, 0247): one version per person and
 * month, in force until the next one. The pay that hangs on a version is only in
 * `./private`; a database trigger carries it over to a new version. Server-only.
 */
import { and, asc, db, desc, eq, gt, inArray, isNull, lte, or, salesMembers, salesPlanVersions, salesTemplates, sql, users } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { parseInput, salesChange, SalesError, type Queryable, type Result, type SalesErrorCode, type Tx } from "./access.server";
import { cairoMonth, monthBounds, nextMonth } from "./month.lib";
import { payRulesSchema, type PayRules } from "./rules.lib";

type MemberRow = typeof salesMembers.$inferSelect;

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** The rules in force for a person in a month, or null when no plan had started. */
export async function rulesFor(memberId: string, month: string, q: Queryable = db): Promise<PayRules | null> {
  monthBounds(month); // Refuses anything but a month.
  const [row] = await q
    .select({ rules: salesPlanVersions.rules })
    .from(salesPlanVersions)
    .where(and(eq(salesPlanVersions.memberId, memberId), lte(salesPlanVersions.effectiveMonth, month)))
    .orderBy(desc(salesPlanVersions.effectiveMonth))
    .limit(1);
  return row ? payRulesSchema.parse(row.rules) : null;
}

/**
 * For each person, the later months that have rules of their own: a change from `month`
 * on ends there. The same with or without a salary, which this knows nothing about.
 */
export async function laterPlanMonths(q: Queryable, memberIds: string[], month: string): Promise<Map<string, string[]>> {
  const rows = await q
    .select({ memberId: salesPlanVersions.memberId, month: salesPlanVersions.effectiveMonth })
    .from(salesPlanVersions)
    .where(and(inArray(salesPlanVersions.memberId, memberIds), gt(salesPlanVersions.effectiveMonth, month)))
    .orderBy(asc(salesPlanVersions.effectiveMonth));
  const months = new Map<string, string[]>();
  for (const row of rows) months.set(row.memberId, [...(months.get(row.memberId) ?? []), row.month]);
  return months;
}

/** Locks a person for a change, after `lockTeam`. */
export async function lockMember(tx: Tx, memberId: string): Promise<MemberRow> {
  const [row] = await tx.select().from(salesMembers).where(eq(salesMembers.id, memberId)).for("update");
  if (!row) throw new SalesError("not_found");
  return row;
}

/**
 * Whether an employee record is the admin's own: linked to their login, or waiting for
 * their email, which would make it theirs at the next sign-in. `linkSalesMember` goes by
 * the login's email, which can differ from the profile's for a while: both count.
 */
export async function ownRecordTest(q: Queryable, actorId: string): Promise<(member: Pick<MemberRow, "userId" | "email">) => boolean> {
  const [actor] = await q
    .select({ email: users.email, login: sql<string | null>`(SELECT au.email FROM auth.users au WHERE au.id = ${actorId})` })
    .from(users)
    .where(eq(users.id, actorId));
  const emails = [actor?.email, actor?.login].map((email) => email?.toLowerCase());
  return (member) => member.userId === actorId || (member.userId === null && emails.includes(member.email.toLowerCase()));
}

/** Whom an admin can't be fair about: themself, and the people whose manager they are. `ids`: of their own records. */
export type OwnPeople = { ids: string[]; isOwn: (member: Pick<MemberRow, "userId" | "email">) => boolean; isOwnTeam: (member: Pick<MemberRow, "managerId">) => boolean };
export async function ownPeople(q: Queryable, actorId: string): Promise<OwnPeople> {
  const isOwn = await ownRecordTest(q, actorId);
  const maybe = await q
    .select({ id: salesMembers.id, userId: salesMembers.userId, email: salesMembers.email })
    .from(salesMembers)
    .where(or(eq(salesMembers.userId, actorId), isNull(salesMembers.userId)));
  const ids = maybe.filter(isOwn).map((member) => member.id);
  return { ids, isOwn, isOwnTeam: ({ managerId }) => managerId !== null && ids.includes(managerId) };
}

export async function assertNotOwn(q: Queryable, actorId: string, member: Pick<MemberRow, "userId" | "email">): Promise<void> {
  if ((await ownRecordTest(q, actorId))(member)) throw new SalesError("own_account");
}

/**
 * Why a plan can't start in this month, or null. The running month is open only to
 * somebody with no plan yet, or with pay access (`./private`).
 */
export function planRefusal(
  member: Pick<MemberRow, "status">,
  at: { month: string; now: Date; hasPlan: boolean; payAccess: boolean },
): SalesErrorCode | null {
  const running = cairoMonth(at.now);
  if (member.status === "ended") return "ended";
  if (at.month < running) return "past_month";
  if (at.month === running && at.hasPlan && !at.payAccess) return "needs_pay_access";
  return null;
}

/** Saves the version of a month, in place when there is one, with its audit row. The caller did every check. */
export async function writePlanVersion(
  tx: Tx,
  actorId: string,
  plan: { memberId: string; month: string; rules: PayRules; templateId: string | null },
): Promise<string> {
  const saved = { rules: plan.rules, templateId: plan.templateId, createdBy: actorId };
  const [row] = await tx
    .insert(salesPlanVersions)
    .values({ memberId: plan.memberId, effectiveMonth: plan.month, ...saved })
    .onConflictDoUpdate({ target: [salesPlanVersions.memberId, salesPlanVersions.effectiveMonth], set: { ...saved, updatedAt: sql`now()` } })
    .returning({ id: salesPlanVersions.id });
  // No amounts: every admin reads the audit log, also one who may not see this team.
  await writeAdminAudit(tx, {
    actorId,
    sellerId: null,
    targetType: "sales_member",
    targetId: plan.memberId,
    action: "sales_plan_saved",
    before: {},
    after: { month: plan.month, templateId: plan.templateId },
    reason: "Bonus plan saved",
  });
  return row!.id;
}

const planShape = {
  memberId: z.uuid(),
  /** The first month of the new rules; left out: next month. */
  month: monthSchema.optional(),
  rules: payRulesSchema,
  /** The template the rules started from. */
  templateId: z.uuid().nullable().default(null),
};
export const planSchema = z.strictObject(planShape);
export type PlanInput = z.input<typeof planSchema>;

/** `laterMonths`: the later months with rules of their own, where this change ends. */
export type SavedPlan = { versionId: string; month: string; laterMonths: string[] };

/** One person's new rules, shared by `savePlan` and the version with pay in `./private`. */
export async function savePlanIn(tx: Tx, actorId: string, plan: z.output<typeof planSchema>, payAccess: boolean): Promise<SavedPlan & { hadPlan: boolean }> {
  const now = new Date();
  const month = plan.month ?? nextMonth(cairoMonth(now));
  const member = await lockMember(tx, plan.memberId);
  await assertNotOwn(tx, actorId, member);
  const hadPlan = (await rulesFor(member.id, month, tx)) !== null;
  const refusal = planRefusal(member, { month, now, hasPlan: hadPlan, payAccess });
  if (refusal) throw new SalesError(refusal);
  await assertTemplate(tx, plan.templateId);
  const versionId = await writePlanVersion(tx, actorId, { ...plan, memberId: member.id, month });
  return { versionId, month, laterMonths: (await laterPlanMonths(tx, [member.id], month)).get(member.id) ?? [], hadPlan };
}

export async function assertTemplate(tx: Tx, templateId: string | null): Promise<void> {
  if (templateId === null) return;
  const [row] = await tx.select({ id: salesTemplates.id }).from(salesTemplates).where(eq(salesTemplates.id, templateId));
  if (!row) throw new SalesError("not_found");
}

/**
 * New rules for one person from a month on. The salary and notes stay as they are, and
 * nothing here says what they are or whether they are set. The running month is refused
 * (`needs_pay_access`) unless it is the person's first plan.
 */
export async function savePlan(actorId: string, input: PlanInput, q: Queryable = db): Promise<Result<SavedPlan>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { versionId, month, laterMonths } = await savePlanIn(tx, actorId, parseInput(planSchema, input), false);
    return { versionId, month, laterMonths };
  });
}
