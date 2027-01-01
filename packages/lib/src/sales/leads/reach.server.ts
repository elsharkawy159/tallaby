/**
 * Who may reach which lead (ROADMAP.md F-202d, 0258; spec, sections 4 and 10): the one place
 * that decides it. Server-only.
 *
 * - A member's record is found by their login, in the transaction of the lead: nobody passes a
 *   member's id in. They must be active, and have reached their joining day; leads can be given
 *   to them before it. An admin needs `sales.manage`.
 * - Own leads: `leads.own`. The team's: `leads.team`, which is every person whose manager this
 *   is today, and the leads given to the team that nobody owns.
 * - Locks, always in this order: the viewer's row, the row of who gets the leads, the leads by id.
 */
import { and, eq, inArray, isNull, or, salesLeadActivities, salesLeads, salesMembers, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { isUuid } from "../../admin/saas.lib";
import { cairoToday } from "../../products/preorder.lib";
import { isSwitchOn } from "../../stores/platform-switches.server";
import { assertSalesAdmin, SalesAccessError, type Queryable, type Tx } from "../access.server";
import { employedOn } from "../employment.server";
import { can, type SalesRole } from "../roles.lib";
import { CLOSED_STATUSES, type LeadViewer } from "./leads.lib";

export type LeadReach =
  | { kind: "admin"; id: string }
  /** `id` is the sales_members.id. `team`: who they manage, or null without `leads.team`. */
  | { kind: "member"; id: string; assigns: boolean; team: string[] | null };

/**
 * The employee behind a login who works with the team today: active, and employed by the dates
 * of now or of an earlier time here. Null for anybody else, and for everybody while the team
 * is closed. `lock` holds their row until the end of the transaction.
 */
export async function workingMember(q: Queryable, userId: string, lock?: "share" | "no key update"): Promise<{ id: string; role: SalesRole } | null> {
  if (!isUuid(userId) || !(await isSwitchOn("sales_team_open", q))) return null;
  const query = q
    .select({ id: salesMembers.id, role: sql<SalesRole>`${salesMembers.role}` })
    .from(salesMembers)
    .where(and(eq(salesMembers.userId, userId), eq(salesMembers.status, "active"), employedOn(cairoToday())));
  const [member] = lock ? await query.for(lock) : await query;
  return member ?? null;
}

/** A manager's people, of their leads and of their months alike: everybody whose manager they are today. */
export const peopleOf = (managerId: string): SQL => eq(salesMembers.managerId, managerId);

/**
 * What this viewer reaches now, or null: nothing. For a write, `lock` holds a member's row
 * until the end: `share` so they can't leave meanwhile, `no key update` so only one write of
 * theirs runs at a time.
 */
export async function leadReach(q: Queryable, viewer: LeadViewer, lock?: "share" | "no key update"): Promise<LeadReach | null> {
  if (viewer.kind === "admin") {
    try {
      await assertSalesAdmin(q, viewer.userId, "sales.manage");
    } catch (error) {
      if (error instanceof SalesAccessError) return null;
      throw error;
    }
    return { kind: "admin", id: viewer.userId };
  }
  const member = await workingMember(q, viewer.userId, lock);
  if (!member || !can(member.role, "leads.own")) return null;
  const team = can(member.role, "leads.team")
    ? (await q.select({ id: salesMembers.id }).from(salesMembers).where(peopleOf(member.id))).map((row) => row.id)
    : null;
  return { kind: "member", id: member.id, assigns: can(member.role, "leads.assign"), team };
}

/** The condition of every query of leads. */
export function inReach(reach: LeadReach): SQL {
  if (reach.kind === "admin") return sql`true`;
  if (!reach.team) return eq(salesLeads.ownerMemberId, reach.id);
  return or(inArray(salesLeads.ownerMemberId, [reach.id, ...reach.team]), and(isNull(salesLeads.ownerMemberId), eq(salesLeads.teamManagerId, reach.id)))!;
}

const closed = sql.join(CLOSED_STATUSES.map((status) => sql.raw(`'${status}'`)), sql`, `);
export const isClosedStatus = (status: SQL) => sql<boolean>`${status} IN (${closed})`;
export const isOpenLead = sql<boolean>`${salesLeads.status} NOT IN (${closed})`;

/** Later than any time the lead has, also when two saves meet: `updateLead` compares it. */
export const savedNow = sql`greatest(clock_timestamp(), ${salesLeads.updatedAt} + interval '1 microsecond')`;

export type Holder = { ownerMemberId: string | null; teamManagerId: string | null };
/** Who has a lead, as its history keeps it. */
export const holderValue = (holder: Holder) => (holder.ownerMemberId ? `member:${holder.ownerMemberId}` : holder.teamManagerId ? `team:${holder.teamManagerId}` : null);

/** Who changes a lead; null: the system. */
type Actor = { kind: "member" | "admin"; id: string } | null;
const NOBODY: Holder = { ownerMemberId: null, teamManagerId: null };

/** The history of leads that were given: one row each, at the real time, because a sign-up asks who had the lead at its moment. */
export async function recordGiven(tx: Tx, actor: Actor, given: { id: string; from?: Holder; to: Holder }[]): Promise<void> {
  // By thousands: a row has five values, and a query takes 65,534.
  for (let at = 0; at < given.length; at += 5000) {
    await tx.insert(salesLeadActivities).values(
      given.slice(at, at + 5000).map(({ id, from = NOBODY, to }) => ({ leadId: id, kind: "assignment", fromValue: holderValue(from), toValue: holderValue(to), actorKind: actor?.kind, actorId: actor?.id, createdAt: sql`clock_timestamp()` })),
    );
  }
}

/** Gives leads the caller has locked to somebody, or to nobody, with their history. */
export async function giveLeads(tx: Tx, actor: Actor, leads: (Holder & { id: string })[], to: Holder): Promise<void> {
  if (leads.length === 0) return;
  await tx.update(salesLeads).set({ ...to, updatedAt: savedNow }).where(sql`${salesLeads.id} = ANY(${`{${leads.map((lead) => lead.id).join(",")}}`}::uuid[])`);
  await recordGiven(tx, actor, leads.map((lead) => ({ id: lead.id, from: lead, to })));
}

/** A lead that was closed is open again: when its owner left meanwhile, it goes to their team, as their open ones did. */
export async function giveIfOwnerLeft(tx: Tx, actor: Actor, lead: Holder & { id: string }): Promise<boolean> {
  if (!lead.ownerMemberId) return false;
  const [owner] = await tx.select({ status: salesMembers.status, managerId: salesMembers.managerId }).from(salesMembers).where(eq(salesMembers.id, lead.ownerMemberId));
  if (owner?.status !== "ended") return false;
  await giveLeads(tx, actor, [lead], { ownerMemberId: null, teamManagerId: owner.managerId });
  return true;
}

const HELD = { id: salesLeads.id, ownerMemberId: salesLeads.ownerMemberId, teamManagerId: salesLeads.teamManagerId, isOpen: isOpenLead };

/** Somebody no longer manages: what their team had and nobody owned waits for an admin. */
export async function freeTeamLeads(tx: Tx, adminId: string, managerId: string): Promise<number> {
  const held = await tx.select(HELD).from(salesLeads).where(eq(salesLeads.teamManagerId, managerId)).orderBy(salesLeads.id).for("update");
  await giveLeads(tx, { kind: "admin", id: adminId }, held, { ownerMemberId: null, teamManagerId: null });
  return held.length;
}

/**
 * Somebody leaves: their open leads stay with their manager's team. Runs in the transaction
 * that ends them, which has locked their row. The closed ones are locked too, and keep their
 * owner: one that is opened again at this moment is either seen here as open, or its save
 * waits and sees that the owner left.
 */
export async function freeLeads(tx: Tx, adminId: string, leaver: { id: string; managerId: string | null }): Promise<number> {
  const held = await tx
    .select(HELD)
    .from(salesLeads)
    .where(or(eq(salesLeads.ownerMemberId, leaver.id), eq(salesLeads.teamManagerId, leaver.id)))
    .orderBy(salesLeads.id)
    .for("update");
  const actor = { kind: "admin", id: adminId } as const;
  const own = held.filter((lead) => lead.ownerMemberId === leaver.id && lead.isOpen);
  const team = held.filter((lead) => lead.teamManagerId === leaver.id);
  await giveLeads(tx, actor, own, { ownerMemberId: null, teamManagerId: leaver.managerId });
  await giveLeads(tx, actor, team, { ownerMemberId: null, teamManagerId: null });
  return own.length + team.length;
}
