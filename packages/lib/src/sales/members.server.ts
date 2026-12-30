/**
 * People of the sales team (ROADMAP.md F-202d, 0247): one row per person, for good.
 * Nothing here knows about pay. Server-only.
 *
 * Lock order: the manager's row, then the person's, then the rest of a team.
 */
import { and, db, desc, eq, isNull, ne, salesMemberPeriods, salesMembers, sql } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import type { AdminAuditAction } from "../admin/admin.lib";
import { cairoDate } from "../emails/seller-insights.lib";
import { joinSchema } from "../partners/partners.lib";
import { pgCode } from "../partners/partners.server";
import { parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type Tx } from "./access.server";
import { generateSalesCode } from "./code.lib";
import { cairoMonth } from "./month.lib";
import { assertNotOwn, assertTemplate, lockMember, ownRecordTest, writePlanVersion } from "./plans.server";
import type { SalesRole } from "./roles.lib";
import { payRulesSchema } from "./rules.lib";

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "custom"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type SalesMemberStatus = "invited" | "active" | "paused" | "ended";

/** Safe for the person's own pages: no pay, and no hint that there is any. */
export type SalesMember = {
  id: string;
  userId: string | null;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  employeeNumber: string | null;
  role: SalesRole;
  status: SalesMemberStatus;
  managerId: string | null;
  employmentType: EmploymentType;
  hoursPerDay: number;
  /** Cairo days, both worked. */
  joinedOn: string;
  endedOn: string | null;
  currency: string;
  referralCode: string;
  locale: "ar" | "en";
};

type MemberRow = typeof salesMembers.$inferSelect;

function toMember(row: MemberRow): SalesMember {
  return {
    id: row.id,
    userId: row.userId,
    email: row.email,
    name: row.name,
    phone: row.phone,
    avatarUrl: row.avatarUrl,
    employeeNumber: row.employeeNumber,
    role: row.role as SalesRole,
    status: row.status as SalesMemberStatus,
    managerId: row.managerId,
    employmentType: row.employmentType as EmploymentType,
    hoursPerDay: Number(row.hoursPerDay),
    joinedOn: row.joinedOn,
    endedOn: row.endedOn,
    currency: row.currency,
    referralCode: row.referralCode,
    locale: row.locale as SalesMember["locale"],
  };
}

/** The employee behind a login, whatever their status, or null. */
export async function getSalesMember(userId: string, q: Queryable = db): Promise<SalesMember | null> {
  const [row] = await q.select().from(salesMembers).where(eq(salesMembers.userId, userId)).limit(1);
  return row ? toMember(row) : null;
}

/**
 * Gives a login the employee record that waits for its email, once, and answers the
 * record the login has. The email must be the login's own and confirmed: checked here
 * too, so a caller's mistake can't hand over a record. After that no change of email, on
 * either side, moves the record. Someone who left before signing in gets nothing.
 */
export async function linkSalesMember(userId: string, confirmedEmail: string): Promise<SalesMember | null> {
  try {
    const own = await getSalesMember(userId);
    if (own) return own;
    await db
      .update(salesMembers)
      .set({ userId, status: sql`CASE WHEN ${salesMembers.status} = 'invited' THEN 'active' ELSE ${salesMembers.status} END`, updatedAt: sql`now()` })
      .where(
        and(
          sql`lower(${salesMembers.email}) = lower(${confirmedEmail.trim()})`,
          isNull(salesMembers.userId),
          ne(salesMembers.status, "ended"),
          sql`EXISTS (SELECT 1 FROM auth.users au WHERE au.id = ${userId} AND lower(au.email) = lower(${confirmedEmail.trim()}) AND au.email_confirmed_at IS NOT NULL)`,
        ),
      );
    return await getSalesMember(userId);
  } catch (error) {
    throw withoutValues(error);
  }
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

const memberFields = {
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  name: joinSchema.shape.name,
  phone: joinSchema.shape.phone.nullable(),
  avatarUrl: z.url({ protocol: /^https$/ }).max(500).nullable(),
  employeeNumber: z.string().trim().min(1).max(32).nullable(),
  role: z.enum(["specialist", "manager"]),
  managerId: z.uuid().nullable(),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  hoursPerDay: z.number().positive().max(24).multipleOf(0.5),
  joinedOn: z.iso.date(),
  locale: z.enum(["ar", "en"]),
};

const createSchema = z.strictObject({
  ...memberFields,
  phone: memberFields.phone.default(null),
  avatarUrl: memberFields.avatarUrl.default(null),
  employeeNumber: memberFields.employeeNumber.default(null),
  managerId: memberFields.managerId.default(null),
  locale: memberFields.locale.default("ar"),
  /** A manager may have none. Starts in the month they join, or now when that is past. */
  plan: z.strictObject({ rules: payRulesSchema, templateId: z.uuid().nullable().default(null) }).nullable().default(null),
});
export type CreateMemberInput = z.input<typeof createSchema>;

const updateSchema = z.strictObject({ memberId: z.uuid(), ...z.strictObject(memberFields).partial().shape });
export type UpdateMemberInput = z.input<typeof updateSchema>;

const CODE_ATTEMPTS = 5;
const TAKEN = { sales_members_email_key: "email_taken", sales_members_employee_number_key: "employee_number_taken" } as const;

/** The unique constraint a write ran into, or null. */
function takenBy(error: unknown): string | null {
  const cause = (error as { cause?: { constraint_name?: string } })?.cause ?? (error as { constraint_name?: string });
  return pgCode(error) === "23505" ? (cause?.constraint_name ?? null) : null;
}

function refuseTaken(error: unknown): never {
  const constraint = takenBy(error);
  if (constraint && constraint in TAKEN) throw new SalesError(TAKEN[constraint as keyof typeof TAKEN]);
  throw error;
}

/** A manager must be an active manager, and stays one until this change is saved. */
async function assertManager(tx: Tx, managerId: string | null | undefined, memberId?: string): Promise<void> {
  if (!managerId) return;
  if (managerId === memberId) throw new SalesError("manager_invalid");
  const [row] = await tx.select({ role: salesMembers.role, status: salesMembers.status }).from(salesMembers).where(eq(salesMembers.id, managerId)).for("share");
  if (row?.role !== "manager" || row.status !== "active") throw new SalesError("manager_invalid");
}

/** Someone who no longer manages leaves a team without a manager, for an admin to give away. */
const releaseTeam = async (tx: Tx, managerId: string): Promise<number> =>
  (await tx.update(salesMembers).set({ managerId: null, updatedAt: sql`now()` }).where(eq(salesMembers.managerId, managerId)).returning({ id: salesMembers.id })).length;

const audit = (tx: Tx, actorId: string, memberId: string, action: AdminAuditAction, reason: string, before: Record<string, unknown>, after: Record<string, unknown>) =>
  writeAdminAudit(tx, { actorId, sellerId: null, targetType: "sales_member", targetId: memberId, action, before, after, reason });

/**
 * Adds a person. Their email may have no login yet, or already be a partner's, a
 * seller's or an admin's: the record waits for its owner to sign in. The salary is "not
 * set" until `setPay`, in the same transaction for an admin who may see pay.
 */
export async function createMember(
  actorId: string,
  input: CreateMemberInput,
  q: Queryable = db,
): Promise<Result<{ memberId: string; versionId: string | null }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { plan, hoursPerDay, ...person } = parseInput(createSchema, input);
    await assertNotOwn(tx, actorId, { userId: null, email: person.email });
    await assertManager(tx, person.managerId);
    if (plan) await assertTemplate(tx, plan.templateId);

    const memberId = await insertMember(tx, { ...person, hoursPerDay: String(hoursPerDay) });
    await audit(tx, actorId, memberId, "sales_member_created", "Employee added", {}, { role: person.role, employmentType: person.employmentType, joinedOn: person.joinedOn });
    if (!plan) return { memberId, versionId: null };

    const [joining, running] = [person.joinedOn.slice(0, 7), cairoMonth(new Date())];
    const versionId = await writePlanVersion(tx, actorId, { memberId, month: joining > running ? joining : running, ...plan });
    return { memberId, versionId };
  });
}

async function insertMember(tx: Tx, person: Omit<typeof salesMembers.$inferInsert, "referralCode">): Promise<string> {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    try {
      const [row] = await tx.transaction((inner) =>
        inner.insert(salesMembers).values({ ...person, referralCode: generateSalesCode() }).returning({ id: salesMembers.id }),
      );
      return row!.id;
    } catch (error) {
      if (takenBy(error) !== "sales_members_referral_code_key") refuseTaken(error);
    }
  }
  throw new Error("Could not create an employee code");
}

/** What an admin who is also an employee may change on their own record. */
const OWN_FIELDS: readonly string[] = ["name", "phone", "avatarUrl", "locale"];
/** Every admin reads the audit log: of these it says that they changed, not to what. */
const PERSONAL_FIELDS: readonly string[] = ["email", "name", "phone", "avatarUrl", "employeeNumber", "locale"];

/** Changes the fields given and leaves the rest. The plan, the status and the pay have functions of their own. */
export async function updateMember(actorId: string, input: UpdateMemberInput, q: Queryable = db): Promise<Result> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, ...given } = parseInput(updateSchema, input);
    // Before the person's own row, see the lock order. Only checked when it is a new one.
    const [saved] = await tx.select({ managerId: salesMembers.managerId }).from(salesMembers).where(eq(salesMembers.id, memberId));
    if (given.managerId !== undefined && given.managerId !== saved?.managerId) await assertManager(tx, given.managerId, memberId);

    const row = await lockMember(tx, memberId);
    if (row.status === "ended") throw new SalesError("ended");
    const before = toMember(row);
    const changed = (Object.keys(given) as (keyof typeof given)[]).filter((key) => given[key] !== undefined && given[key] !== before[key]);
    if (changed.length === 0) return {};

    const isOwn = await ownRecordTest(tx, actorId);
    if (isOwn(row) && changed.some((key) => !OWN_FIELDS.includes(key))) throw new SalesError("own_account");
    // Nor make somebody's waiting record their own.
    if (given.email !== undefined && !isOwn(row) && isOwn({ userId: row.userId, email: given.email })) throw new SalesError("own_account");
    if (given.joinedOn !== undefined) await assertAfterLastPeriod(tx, memberId, given.joinedOn);

    const { hoursPerDay, ...fields } = given;
    await tx
      .transaction((inner) =>
        inner
          .update(salesMembers)
          .set({ ...fields, ...(hoursPerDay !== undefined && { hoursPerDay: String(hoursPerDay) }), updatedAt: sql`now()` })
          .where(eq(salesMembers.id, memberId)),
      )
      .catch(refuseTaken);
    const released = row.role === "manager" && given.role === "specialist" ? await releaseTeam(tx, memberId) : 0;

    const open = changed.filter((key) => !PERSONAL_FIELDS.includes(key));
    await audit(
      tx,
      actorId,
      memberId,
      "sales_member_updated",
      "Employee edited",
      Object.fromEntries(open.map((key) => [key, before[key]])),
      { ...Object.fromEntries(open.map((key) => [key, given[key]])), fields: changed, ...(released > 0 && { teamReleased: released }) },
    );
    return {};
  });
}

async function assertAfterLastPeriod(tx: Tx, memberId: string, joinedOn: string): Promise<void> {
  const [last] = await tx
    .select({ endedOn: salesMemberPeriods.endedOn })
    .from(salesMemberPeriods)
    .where(eq(salesMemberPeriods.memberId, memberId))
    .orderBy(desc(salesMemberPeriods.endedOn))
    .limit(1);
  if (last && joinedOn <= last.endedOn) throw new SalesError("before_last_day");
}

const statusSchema = z
  .strictObject({
    memberId: z.uuid(),
    status: z.enum(["active", "paused", "ended"]),
    /** The last day worked, for `ended`; left out: today. */
    endedOn: z.iso.date().optional(),
  })
  .refine(({ status, endedOn }) => status === "ended" || endedOn === undefined, { path: ["endedOn"] });
export type SetStatusInput = z.input<typeof statusSchema>;

/**
 * Pauses, resumes or ends a person's work. Someone who never signed in goes back to
 * `invited`, not `active`. `ended` is final here: only `bringBackMember` undoes it.
 */
export async function setMemberStatus(actorId: string, input: SetStatusInput, q: Queryable = db): Promise<Result<{ status: SalesMemberStatus }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, ...wanted } = parseInput(statusSchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status === "ended") throw new SalesError("ended");

    const status: SalesMemberStatus = wanted.status === "active" && row.userId === null ? "invited" : wanted.status;
    if (status === row.status) return { status };
    const endedOn = status === "ended" ? lastDay(row.joinedOn, wanted.endedOn) : null;
    await tx.update(salesMembers).set({ status, endedOn, updatedAt: sql`now()` }).where(eq(salesMembers.id, memberId));
    const released = status === "ended" ? await releaseTeam(tx, memberId) : 0;
    await audit(tx, actorId, memberId, "sales_member_status_set", "Employee status changed", { status: row.status }, {
      status,
      ...(endedOn && { endedOn }),
      ...(released > 0 && { teamReleased: released }),
    });
    return { status };
  });
}

/** Never before the joining day, and not in the future: access stops at once. Someone who never started ends on the joining day. */
function lastDay(joinedOn: string, given: string | undefined): string {
  const today = cairoDate(new Date());
  const latest = joinedOn > today ? joinedOn : today;
  const day = given ?? latest;
  if (day < joinedOn) throw new SalesError("before_joining");
  if (day > latest) throw new SalesError("future_date");
  return day;
}

const bringBackSchema = z.strictObject({ memberId: z.uuid(), joinedOn: z.iso.date() });

/**
 * Somebody who left works here again: the same record, code, merchants and plans. The time
 * that ended goes to `sales_member_periods`, so its months still count the days worked then.
 */
export async function bringBackMember(actorId: string, input: z.input<typeof bringBackSchema>, q: Queryable = db): Promise<Result<{ status: SalesMemberStatus }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, joinedOn } = parseInput(bringBackSchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status !== "ended" || row.endedOn === null) throw new SalesError("not_ended");
    if (joinedOn <= row.endedOn) throw new SalesError("before_last_day");

    await tx.insert(salesMemberPeriods).values({ memberId, joinedOn: row.joinedOn, endedOn: row.endedOn });
    const [manager] = row.managerId
      ? await tx.select({ role: salesMembers.role, status: salesMembers.status }).from(salesMembers).where(eq(salesMembers.id, row.managerId))
      : [];
    const keepsManager = manager?.role === "manager" && manager.status === "active";
    const status: SalesMemberStatus = row.userId === null ? "invited" : "active";
    await tx
      .update(salesMembers)
      .set({ status, joinedOn, endedOn: null, ...(!keepsManager && { managerId: null }), updatedAt: sql`now()` })
      .where(eq(salesMembers.id, memberId));
    await audit(tx, actorId, memberId, "sales_member_returned", "Employee came back", { status: "ended", joinedOn: row.joinedOn, endedOn: row.endedOn }, { status, joinedOn });
    return { status };
  });
}
