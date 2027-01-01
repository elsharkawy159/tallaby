/**
 * People of the sales team as Admin lists, opens and saves them (ROADMAP.md F-202d).
 * Nothing here knows about pay: `./private` has the same saves with it. Server-only.
 */
import { and, asc, db, eq, isNull, ne, salesMemberPeriods, salesMembers, salesPlanVersions, salesTemplates, sql, users } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { ADMIN_LIST_PAGE_SIZE, isUuid, likePattern, pageCount } from "../admin/saas.lib";
import { must, parseInput, salesChange, SalesError, salesRead, type Queryable, type Result, type Tx } from "./access.server";
import { toMember, updateMember, updateSchema, type EmploymentType, type SalesMember, type SalesMemberStatus } from "./members.server";
import { ownPeople, ownRecordTest, planSchema, savePlan, type OwnPeople, type SavedPlan } from "./plans.server";
import { peopleRevisions } from "./revision.server";
import type { SalesRole } from "./roles.lib";
import { payRulesSchema, type PayRules } from "./rules.lib";

export type PeopleFilter = {
  /** Part of a name, email, phone, employee number or code. */
  q: string | null;
  role: SalesRole | null;
  status: SalesMemberStatus | null;
  /** A manager's id, or "none" for people without one. */
  manager: string | null;
  page: number;
};

export type PersonRow = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: SalesRole;
  status: SalesMemberStatus;
  managerName: string | null;
  employmentType: EmploymentType;
  hoursPerDay: number;
  joinedOn: string;
  endedOn: string | null;
  /** Has bonus rules, also ones that start later. */
  hasPlan: boolean;
  /** They signed in once and that login no longer exists. */
  loginDeleted: boolean;
  isOwn: boolean;
};

const managers = alias(salesMembers, "manager");

/** One page of people: those who left last, then by name. A page past the end gives the last one. */
export async function listPeople(actorId: string, filter: PeopleFilter, q: Queryable = db): Promise<Result<{ people: PersonRow[]; total: number; page: number; pages: number }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const conditions: SQL[] = [];
    if (filter.role) conditions.push(eq(salesMembers.role, filter.role));
    if (filter.status) conditions.push(eq(salesMembers.status, filter.status));
    if (filter.manager === "none") conditions.push(isNull(salesMembers.managerId));
    else if (filter.manager) conditions.push(isUuid(filter.manager) ? eq(salesMembers.managerId, filter.manager) : sql`false`);
    const text = filter.q?.trim();
    if (text) {
      const like = likePattern(text);
      conditions.push(sql`(${salesMembers.name} ILIKE ${like} OR ${salesMembers.email} ILIKE ${like} OR ${salesMembers.phone} ILIKE ${like} OR ${salesMembers.employeeNumber} ILIKE ${like} OR ${salesMembers.referralCode} ILIKE ${like})`);
    }
    const where = and(...conditions);
    const total = await q.$count(salesMembers, where);
    const pages = pageCount(total);
    const page = Math.min(Math.max(1, Math.trunc(filter.page) || 1), pages);
    const rows = await q
      .select({
        member: salesMembers,
        managerName: managers.name,
        hasPlan: sql<boolean>`EXISTS (SELECT 1 FROM ${salesPlanVersions} v WHERE v.member_id = ${salesMembers.id})`,
      })
      .from(salesMembers)
      .leftJoin(managers, eq(managers.id, salesMembers.managerId))
      .where(where)
      .orderBy(sql`${salesMembers.status} = 'ended'`, asc(sql`lower(${salesMembers.name})`), asc(salesMembers.id))
      .limit(ADMIN_LIST_PAGE_SIZE)
      .offset((page - 1) * ADMIN_LIST_PAGE_SIZE);
    const isOwn = await ownRecordTest(q, actorId);
    const people = rows.map(({ member, managerName, hasPlan }): PersonRow => {
      const { id, name, email, avatarUrl, role, status, employmentType, hoursPerDay, joinedOn, endedOn } = toMember(member);
      return { id, name, email, avatarUrl, role, status, managerName, employmentType, hoursPerDay, joinedOn, endedOn, hasPlan, loginDeleted: loginDeleted(member), isOwn: isOwn(member) };
    });
    return { people, total, page, pages };
  });
}

const loginDeleted = (row: { userId: string | null; linkedAt: string | null }) => row.userId === null && row.linkedAt !== null;

export type SalesManager = { id: string; name: string; status: SalesMemberStatus };

/** Managers who still work here, for the filter and the choice of a manager (only an active one can be chosen). */
export async function listManagers(actorId: string, q: Queryable = db): Promise<Result<{ managers: SalesManager[] }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const rows = await q
      .select({ id: salesMembers.id, name: salesMembers.name, status: salesMembers.status })
      .from(salesMembers)
      .where(and(eq(salesMembers.role, "manager"), ne(salesMembers.status, "ended")))
      .orderBy(asc(sql`lower(${salesMembers.name})`), asc(salesMembers.id));
    return { managers: rows.map((row) => ({ ...row, status: row.status as SalesMemberStatus })) };
  });
}

export type PickablePerson = { id: string; name: string; role: SalesRole; status: SalesMemberStatus };

/** Everybody a template can be applied to: who still works here, without the admin's own record. */
export const listPickable = (actorId: string, q: Queryable = db) => pickable(actorId, q, () => true);

/** Everybody this admin may give a merchant to: the same, without the people whose manager they are (ruling L-30). */
export const listReceivers = (actorId: string, q: Queryable = db) => pickable(actorId, q, (row, { isOwnTeam }) => !isOwnTeam(row));

async function pickable(actorId: string, q: Queryable, fits: (row: { managerId: string | null }, own: OwnPeople) => boolean): Promise<Result<{ people: PickablePerson[] }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const rows = await q
      .select({ id: salesMembers.id, name: salesMembers.name, role: salesMembers.role, status: salesMembers.status, userId: salesMembers.userId, email: salesMembers.email, managerId: salesMembers.managerId })
      .from(salesMembers)
      .where(ne(salesMembers.status, "ended"))
      .orderBy(asc(sql`lower(${salesMembers.name})`), asc(salesMembers.id));
    const own = await ownPeople(q, actorId);
    return { people: rows.filter((row) => !own.isOwn(row) && fits(row, own)).map(({ id, name, role, status }) => ({ id, name, role: role as SalesRole, status: status as SalesMemberStatus })) };
  });
}

/** Bonus rules from a month on, until the next row. */
export type PersonPlan = {
  month: string;
  rules: PayRules;
  templateId: string | null;
  templateName: string | null;
  savedAt: string;
  savedBy: string | null;
};

export type PersonDetail = {
  person: Omit<SalesMember, "userId">;
  managerName: string | null;
  loginDeleted: boolean;
  /** Signed in at least once with the login they still have. */
  hasLogin: boolean;
  isOwn: boolean;
  /** People whose manager this is. */
  teamSize: number;
  /** Earlier times here, for someone who came back. */
  periods: { joinedOn: string; endedOn: string }[];
  /** Oldest first. */
  plans: PersonPlan[];
  /** Goes back with every save of this person (`changed` when somebody saved in between). */
  revision: string;
};

export async function getPerson(actorId: string, memberId: string, q: Queryable = db): Promise<Result<PersonDetail>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    if (!isUuid(memberId)) throw new SalesError("not_found");
    // First: a change while the rest is read makes the code old, never the data.
    const revision = (await peopleRevisions(q, [memberId])).get(memberId);
    const [row] = await q.select({ member: salesMembers, managerName: managers.name }).from(salesMembers).leftJoin(managers, eq(managers.id, salesMembers.managerId)).where(eq(salesMembers.id, memberId));
    if (!row || !revision) throw new SalesError("not_found");
    const plans = await q
      .select({
        month: salesPlanVersions.effectiveMonth,
        rules: salesPlanVersions.rules,
        templateId: salesPlanVersions.templateId,
        templateName: salesTemplates.name,
        savedAt: salesPlanVersions.updatedAt,
        savedBy: sql<string | null>`coalesce(nullif(${users.fullName}, ''), ${users.email})`,
      })
      .from(salesPlanVersions)
      .leftJoin(salesTemplates, eq(salesTemplates.id, salesPlanVersions.templateId))
      .leftJoin(users, eq(users.id, salesPlanVersions.createdBy))
      .where(eq(salesPlanVersions.memberId, memberId))
      .orderBy(asc(salesPlanVersions.effectiveMonth));
    const periods = await q
      .select({ joinedOn: salesMemberPeriods.joinedOn, endedOn: salesMemberPeriods.endedOn })
      .from(salesMemberPeriods)
      .where(eq(salesMemberPeriods.memberId, memberId))
      .orderBy(asc(salesMemberPeriods.joinedOn));
    const { userId, ...person } = toMember(row.member);
    return {
      person,
      managerName: row.managerName,
      loginDeleted: loginDeleted(row.member),
      hasLogin: userId !== null,
      isOwn: (await ownRecordTest(q, actorId))(row.member),
      teamSize: await q.$count(salesMembers, eq(salesMembers.managerId, memberId)),
      periods,
      plans: plans.map((plan) => ({ ...plan, rules: payRulesSchema.parse(plan.rules) })),
      revision,
    };
  });
}

/** After `lockTeam`: refuses a change to a person whom somebody saved since. */
export async function assertUnchanged(tx: Tx, memberId: string, revision: string): Promise<void> {
  const now = isUuid(memberId) ? (await peopleRevisions(tx, [memberId])).get(memberId) : undefined;
  if (now === undefined) throw new SalesError("not_found");
  if (now !== revision) throw new SalesError("changed");
}

/** Runs one change of a person only while they are still as the admin saw them. */
export async function ifUnchanged<T extends object>(
  actorId: string,
  seen: { memberId: string; revision: string },
  run: (tx: Tx) => Promise<Result<T>>,
  q: Queryable = db,
): Promise<Result<T>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    await assertUnchanged(tx, seen.memberId, seen.revision);
    return must(await run(tx));
  });
}

export const personPatchSchema = updateSchema.omit({ memberId: true });
const savePersonSchema = z.strictObject({
  memberId: z.uuid(),
  revision: z.string().max(64),
  /** Only the fields that change. */
  person: personPatchSchema.optional(),
  plan: planSchema.omit({ memberId: true }).optional(),
});
export type SavePersonInput = z.input<typeof savePersonSchema>;

/** Details and new bonus rules of one person together, or neither. The salary stays as it is. */
export async function savePerson(actorId: string, input: SavePersonInput, q: Queryable = db): Promise<Result<{ plan: Omit<SavedPlan, "versionId"> | null }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { memberId, revision, person, plan } = parseInput(savePersonSchema, input);
    await assertUnchanged(tx, memberId, revision);
    if (person) must(await updateMember(actorId, { memberId, ...person }, tx));
    if (!plan) return { plan: null };
    const { month, laterMonths } = must(await savePlan(actorId, { memberId, ...plan }, tx));
    return { plan: { month, laterMonths } };
  });
}
