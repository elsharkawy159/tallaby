/**
 * People of the sales team (ROADMAP.md F-202d, 0247): one row per person, for good.
 * Nothing here knows about pay. Server-only.
 */
import { and, db, desc, eq, isNull, ne, salesMemberPeriods, salesMembers, sql } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import type { AdminAuditAction } from "../admin/admin.lib";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { joinSchema } from "../partners/partners.lib";
import { pgCode } from "../partners/partners.server";
import { parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type Tx } from "./access.server";
import { generateSalesCode } from "./code.lib";
import { freeLeads, freeTeamLeads } from "./leads/reach.server";
import { cairoMonth } from "./month.lib";
import { assertNotOwn, assertTemplate, lockMember, ownRecordTest, writePlanVersion } from "./plans.server";
import type { SalesRole } from "./roles.lib";
import { payRulesSchema } from "./rules.lib";
import { creditChangedDays, creditCounts, type CreditChange } from "./working-days.server";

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
  /** Cairo days, both worked. `endedOn` is the day before `joinedOn` for someone who never started. */
  joinedOn: string;
  endedOn: string | null;
  currency: string;
  referralCode: string;
  locale: "ar" | "en";
};

type MemberRow = typeof salesMembers.$inferSelect;

export function toMember(row: MemberRow): SalesMember {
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
 * either side, moves the record. Nor does a deleted login: its email may be somebody
 * else's by now, so an admin has to invite again. Someone who left before signing in
 * gets nothing. An email alone doesn't show that they are the person invited: sign-ins go
 * through `linkAtSignIn`, which asks for the token of the invitation.
 */
export async function linkSalesMember(userId: string, confirmedEmail: string, q: Queryable = db): Promise<SalesMember | null> {
  try {
    const own = await getSalesMember(userId, q);
    if (own) return own;
    await q
      .update(salesMembers)
      .set({ userId, linkedAt: sql`now()`, status: sql`CASE WHEN ${salesMembers.status} = 'invited' THEN 'active' ELSE ${salesMembers.status} END`, updatedAt: sql`now()` })
      .where(
        and(
          sql`lower(${salesMembers.email}) = lower(${confirmedEmail.trim()})`,
          isNull(salesMembers.userId),
          isNull(salesMembers.linkedAt),
          ne(salesMembers.status, "ended"),
          sql`EXISTS (SELECT 1 FROM auth.users au WHERE au.id = ${userId} AND lower(au.email) = lower(${confirmedEmail.trim()}) AND au.email_confirmed_at IS NOT NULL)`,
        ),
      );
    return await getSalesMember(userId, q);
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

export const updateSchema = z.strictObject({ memberId: z.uuid(), ...z.strictObject(memberFields).partial().shape });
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

/** A manager must be an active manager. */
async function assertManager(tx: Tx, managerId: string | null | undefined, memberId?: string): Promise<void> {
  if (!managerId) return;
  if (managerId === memberId) throw new SalesError("manager_invalid");
  const [row] = await tx.select({ role: salesMembers.role, status: salesMembers.status }).from(salesMembers).where(eq(salesMembers.id, managerId));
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

/**
 * Changes the fields given and leaves the rest. The plan, the status and the pay have
 * functions of their own. `credits`: what another joining day did to the credits.
 */
export async function updateMember(actorId: string, input: UpdateMemberInput, q: Queryable = db): Promise<Result<{ credits?: CreditChange }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, ...given } = parseInput(updateSchema, input);
    const row = await lockMember(tx, memberId);
    if (row.status === "ended") throw new SalesError("ended");
    const before = toMember(row);
    const changed = (Object.keys(given) as (keyof typeof given)[]).filter((key) => given[key] !== undefined && given[key] !== before[key]);
    if (changed.length === 0) return {};

    const isOwn = await ownRecordTest(tx, actorId);
    if (isOwn(row) && changed.some((key) => !OWN_FIELDS.includes(key))) throw new SalesError("own_account");
    // Nor make somebody's waiting record their own.
    if (given.email !== undefined && !isOwn(row) && isOwn({ userId: row.userId, email: given.email })) throw new SalesError("own_account");
    // Only a new one: a paused manager keeps their team.
    if (changed.includes("managerId")) await assertManager(tx, given.managerId, memberId);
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
    const joinedOn = changed.includes("joinedOn") ? given.joinedOn! : null;
    const credits = joinedOn && (await creditChangedDays(tx, actorId, memberId, {
      ...(joinedOn < row.joinedOn ? { from: joinedOn, to: addCalendarDays(row.joinedOn, -1) } : { from: row.joinedOn, to: addCalendarDays(joinedOn, -1) }),
      counts: joinedOn < row.joinedOn,
    }));
    const noLongerManager = row.role === "manager" && given.role === "specialist";
    const released = noLongerManager ? await releaseTeam(tx, memberId) : 0;
    const leadsFreed = noLongerManager ? await freeTeamLeads(tx, actorId, memberId) : 0;

    const open = changed.filter((key) => !PERSONAL_FIELDS.includes(key));
    await audit(
      tx,
      actorId,
      memberId,
      "sales_member_updated",
      "Employee edited",
      Object.fromEntries(open.map((key) => [key, before[key]])),
      { ...Object.fromEntries(open.map((key) => [key, given[key]])), fields: changed, ...(released > 0 && { teamReleased: released }), ...(leadsFreed > 0 && { leadsFreed }), ...(credits && creditCounts(credits)) },
    );
    return { ...(credits && { credits }) };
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
 * `invited`, not `active`. `ended` is final here: only `bringBackMember` undoes it. A last
 * day that has passed takes the credits of the days after it. Who leaves keeps no open lead.
 */
export async function setMemberStatus(actorId: string, input: SetStatusInput, q: Queryable = db): Promise<Result<{ status: SalesMemberStatus; credits?: CreditChange }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, ...wanted } = parseInput(statusSchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status === "ended") throw new SalesError("ended");

    const status: SalesMemberStatus = wanted.status === "active" && row.linkedAt === null ? "invited" : wanted.status;
    if (status === row.status) return { status };
    const endedOn = status === "ended" ? lastDay(row.joinedOn, wanted.endedOn) : null;
    await tx.update(salesMembers).set({ status, endedOn, updatedAt: sql`now()` }).where(eq(salesMembers.id, memberId));
    const credits = endedOn && (await creditChangedDays(tx, actorId, memberId, { from: addCalendarDays(endedOn, 1), to: null, counts: false }));
    const released = status === "ended" ? await releaseTeam(tx, memberId) : 0;
    const leadsFreed = status === "ended" ? await freeLeads(tx, actorId, row) : 0;
    await audit(tx, actorId, memberId, "sales_member_status_set", "Employee status changed", { status: row.status }, {
      status,
      ...(endedOn && { endedOn }),
      ...(released > 0 && { teamReleased: released }),
      ...(leadsFreed > 0 && { leadsFreed }),
      ...(credits && creditCounts(credits)),
    });
    return { status, ...(credits && { credits }) };
  });
}

/**
 * Never before the joining day, and not in the future: access stops at once. For someone
 * who leaves before their first day it is the day before that: no day was worked.
 */
function lastDay(joinedOn: string, given: string | undefined): string {
  const today = cairoDate(new Date());
  if (given === undefined) return joinedOn > today ? addCalendarDays(joinedOn, -1) : today;
  if (given < joinedOn) throw new SalesError("before_joining");
  if (given > today) throw new SalesError("future_date");
  return given;
}

const lastDaySchema = z
  .strictObject({
    memberId: z.uuid(),
    /** The right last day, or `neverStarted`: exactly one of them. */
    endedOn: z.iso.date().optional(),
    neverStarted: z.literal(true).optional(),
    /** Every admin can read it in the audit log. */
    reason: z.string().trim().min(3).max(500),
  })
  .refine(({ endedOn, neverStarted }) => (endedOn === undefined) === (neverStarted === true), { path: ["endedOn"] });

/**
 * Corrects the last day of somebody who left, or says they never worked a day. They stay
 * out, and a final month keeps its days. The credits follow the days.
 */
export async function correctLastDay(actorId: string, input: z.input<typeof lastDaySchema>, q: Queryable = db): Promise<Result<{ credits?: CreditChange }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, reason, ...wanted } = parseInput(lastDaySchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status !== "ended" || row.endedOn === null) throw new SalesError("not_ended");
    const endedOn = wanted.neverStarted ? addCalendarDays(row.joinedOn, -1) : lastDay(row.joinedOn, wanted.endedOn);
    if (endedOn === row.endedOn) return {};

    await tx.update(salesMembers).set({ endedOn, updatedAt: sql`now()` }).where(eq(salesMembers.id, memberId));
    // The days that start or stop counting: after the earlier of the two, up to the later.
    const [earlier, later] = endedOn < row.endedOn ? [endedOn, row.endedOn] : [row.endedOn, endedOn];
    const credits = await creditChangedDays(tx, actorId, memberId, { from: addCalendarDays(earlier, 1), to: later, counts: endedOn > row.endedOn });
    await audit(tx, actorId, memberId, "sales_member_last_day_set", reason, { endedOn: row.endedOn }, { endedOn, ...(wanted.neverStarted && { neverStarted: true }), ...creditCounts(credits) });
    return { credits };
  });
}

const bringBackSchema = z.strictObject({ memberId: z.uuid(), joinedOn: z.iso.date() });

/**
 * Somebody who left works here again: the same record, code, merchants and plans. The time
 * that ended goes to `sales_member_periods`, so its months still count the days worked then.
 * Someone who never started has no such time, and may start on any day. A first day in the
 * past adds the credits of the days since.
 */
export async function bringBackMember(actorId: string, input: z.input<typeof bringBackSchema>, q: Queryable = db): Promise<Result<{ status: SalesMemberStatus; credits: CreditChange }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, joinedOn } = parseInput(bringBackSchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status !== "ended" || row.endedOn === null) throw new SalesError("not_ended");
    if (row.endedOn >= row.joinedOn) await tx.insert(salesMemberPeriods).values({ memberId, joinedOn: row.joinedOn, endedOn: row.endedOn });
    await assertAfterLastPeriod(tx, memberId, joinedOn);
    const [manager] = row.managerId
      ? await tx.select({ role: salesMembers.role, status: salesMembers.status }).from(salesMembers).where(eq(salesMembers.id, row.managerId))
      : [];
    const keepsManager = manager?.role === "manager" && manager.status === "active";
    const status: SalesMemberStatus = row.linkedAt === null ? "invited" : "active";
    await tx
      .update(salesMembers)
      .set({ status, joinedOn, endedOn: null, ...(!keepsManager && { managerId: null }), updatedAt: sql`now()` })
      .where(eq(salesMembers.id, memberId));
    const credits = await creditChangedDays(tx, actorId, memberId, { from: joinedOn, to: null, counts: true });
    await audit(tx, actorId, memberId, "sales_member_returned", "Employee came back", { status: "ended", joinedOn: row.joinedOn, endedOn: row.endedOn }, { status, joinedOn, ...creditCounts(credits) });
    return { status, credits };
  });
}

const inviteSchema = z.strictObject({ memberId: z.uuid() });

/**
 * For a record whose login was deleted: whoever opens its next invitation, from its email, gets
 * it, once. The admin checks first that the email is still this person's, or changes it (`updateMember`).
 */
export async function inviteMemberAgain(actorId: string, input: z.input<typeof inviteSchema>, q: Queryable = db): Promise<Result> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId } = parseInput(inviteSchema, input);
    const row = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, row);
    if (row.status === "ended") throw new SalesError("ended");
    if (row.userId !== null) throw new SalesError("has_login");
    if (row.linkedAt === null) return {};
    const status = row.status === "active" ? "invited" : row.status;
    await tx.update(salesMembers).set({ linkedAt: null, status, updatedAt: sql`now()` }).where(eq(salesMembers.id, memberId));
    await audit(tx, actorId, memberId, "sales_member_invited_again", "Employee invited again", { status: row.status }, { status });
    return {};
  });
}
