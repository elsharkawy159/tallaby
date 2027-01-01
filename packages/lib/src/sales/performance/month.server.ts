/**
 * Reads months of the sales team (ROADMAP.md F-202d, phase 6): who asks, which months and people
 * they reach, and the saved numbers of those. Server-only.
 */
import { salesCredits, salesMembers, salesMemberPeriods, salesPlanVersions, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { isUuid } from "../../admin/saas.lib";
import type { Queryable } from "../access.server";
import type { LeadRefusal } from "../leads/leads.lib";
import { peopleOf, workingMember } from "../leads/reach.server";
import type { SalesMemberStatus } from "../members.server";
import { monthSchema } from "../plans.server";
import { can, type SalesCapability } from "../roles.lib";
import { payRulesSchema } from "../rules.lib";
import { getTeamMember, type TeamMember } from "../session.server";
import type { MonthRecord } from "./performance.lib";

export const NOT_FOUND: LeadRefusal = { ok: false, error: "not_found" };
export const invalid = (field: string): LeadRefusal => ({ ok: false, error: "invalid", fields: [field] });
/** No month of the team is before this one, and Postgres can't read every one that looks like a month. */
export const FIRST_MONTH = "2020-01";
export const isMonth = (month: unknown): month is string => monthSchema.safeParse(month).success && (month as string) >= FIRST_MONTH;

/** The employee behind a login, when their role can do all of this; for anybody else null. */
export async function viewerWho(userId: string, capabilities: SalesCapability[], q: Queryable): Promise<TeamMember | null> {
  const member = isUuid(userId) ? await getTeamMember(userId, q) : null;
  return member && capabilities.every((capability) => can(member.role, capability)) ? member : null;
}

/**
 * The people a manager reads, as a condition on `sales_members`: everybody whose manager they are
 * today, whatever month is asked for, so each person has one reader (ruling D-3). Null for
 * anybody who has no team to read, also a manager who is paused or doesn't work here today.
 */
export async function teamReach(userId: string, capability: SalesCapability, q: Queryable): Promise<SQL | null> {
  const viewer = await workingMember(q, userId);
  return viewer && can(viewer.role, capability) ? peopleOf(viewer.id) : null;
}

export type PersonMonth = { person: { id: string; name: string; avatarUrl: string | null; status: SalesMemberStatus }; record: MonthRecord };

type Row = {
  id: string; name: string; avatar_url: string | null; status: SalesMemberStatus; month: string;
  periods: MonthRecord["periods"]; rules: unknown;
  registered: number; registered_approved: number; paying: number; paying_approved: number; paid_since: number;
};

/**
 * The one read of a month, for everybody `who` names: their days, the plan in force and their live
 * credits, all from one moment. One month, or with `sinceJoining` every one from the first they
 * worked in up to `month`, the newest first. Once months can be closed, a closed one is read from
 * its saved row here and nowhere else.
 */
export async function readMonth(q: Queryable, who: SQL, month: string, { sinceJoining = false } = {}): Promise<PersonMonth[]> {
  const day = sql`${`${month}-01`}::timestamp`;
  const first = sinceJoining
    ? sql`least(${day}, date_trunc('month', least(${salesMembers.joinedOn}, (SELECT min(p.joined_on) FROM ${salesMemberPeriods} p WHERE p.member_id = ${salesMembers.id}))::timestamp))`
    : day;
  const live = (kind: string, more = sql`true`) => sql`(count(*) FILTER (WHERE c.kind = ${kind} AND ${more}))::int`;
  const isApproved = sql`c.state = 'approved'`;
  const rows = await q.execute<Row>(sql`
    SELECT ${salesMembers.id} AS id, ${salesMembers.name} AS name, ${salesMembers.avatarUrl} AS avatar_url, ${salesMembers.status} AS status, m.month,
           jsonb_build_array(jsonb_build_object('joinedOn', ${salesMembers.joinedOn}, 'endedOn', ${salesMembers.endedOn}))
             || coalesce((SELECT jsonb_agg(jsonb_build_object('joinedOn', p.joined_on, 'endedOn', p.ended_on)) FROM ${salesMemberPeriods} p WHERE p.member_id = ${salesMembers.id}), '[]') AS periods,
           (SELECT v.rules FROM ${salesPlanVersions} v WHERE v.member_id = ${salesMembers.id} AND v.effective_month <= m.month ORDER BY v.effective_month DESC LIMIT 1) AS rules,
           counted.*
      FROM ${salesMembers}
     CROSS JOIN LATERAL (SELECT to_char(at, 'YYYY-MM') AS month FROM generate_series(${first}, ${day}, interval '1 month') AS at) m
     CROSS JOIN LATERAL (
       SELECT ${live("registered")} AS registered, ${live("registered", isApproved)} AS registered_approved, ${live("paying")} AS paying, ${live("paying", isApproved)} AS paying_approved,
              ${live("registered", sql`EXISTS (SELECT 1 FROM ${salesCredits} paid WHERE paid.merchant_account_id = c.merchant_account_id AND paid.kind = 'paying' AND paid.state <> 'rejected' AND paid.member_id = c.member_id)`)} AS paid_since
         FROM ${salesCredits} c WHERE c.member_id = ${salesMembers.id} AND c.month = m.month AND c.state <> 'rejected') counted
     WHERE ${who}
     ORDER BY ${salesMembers.name}, ${salesMembers.id}, m.month DESC`);
  return rows.map((row) => ({
    person: { id: row.id, name: row.name, avatarUrl: row.avatar_url, status: row.status },
    record: {
      month: row.month,
      periods: row.periods,
      rules: row.rules === null ? null : payRulesSchema.parse(row.rules),
      all: { registered: row.registered, paying: row.paying },
      approved: { registered: row.registered_approved, paying: row.paying_approved },
      paidSince: row.paid_since,
    },
  }));
}
