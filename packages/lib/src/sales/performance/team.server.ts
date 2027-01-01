/**
 * A manager's team in counts (ROADMAP.md F-202d, phase 6; spec, section 5). A manager never gets a
 * colleague's money: whatever `readMonth` answers leaves this file only through `monthCounts`,
 * whose type has no amount. Server-only.
 */
import { and, db, eq, merchantAcquisitions, merchantFirstPayments, merchantInvites, salesLeadActivities, salesLeads, salesMemberPeriods, salesMembers, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { isUuid } from "../../admin/saas.lib";
import { cairoToday } from "../../products/preorder.lib";
import { withoutValues, type Queryable } from "../access.server";
import { CONTACT_KINDS, type LeadResult } from "../leads/leads.lib";
import { isOpenLead } from "../leads/reach.server";
import { cairoMonth, monthBounds, nextMonth } from "../month.lib";
import { FIRST_MONTH, invalid, isMonth, NOT_FOUND, readMonth, teamReach, type PersonMonth } from "./month.server";
import { isOfPerson, monthCounts, teamTotal, type LaterPerson, type MonthCounts, type TeamFunnel, type TeamPerson, type TeamTotal } from "./performance.lib";

type Leads = TeamPerson["leads"];
const NO_LEADS: Leads = { open: 0, dueToday: 0, late: 0, contactedThisMonth: 0 };
const NO_FUNNEL: TeamFunnel = { given: 0, contacted: 0, invited: 0, registered: 0, paid: 0 };

const personOf = ({ person, record }: PersonMonth, leads: Leads = NO_LEADS): TeamPerson => ({
  memberId: person.id, name: person.name, avatarUrl: person.avatarUrl, status: person.status, month: monthCounts(record), leads,
});

/**
 * The leads of `people`: what each has to do now and whom they contacted in the month. With
 * `receivers`, also the funnel of what those were given in it. One query.
 *
 * The funnel: a lead an employee added themself was given by nobody. One given several times
 * counts from the first. A step counts when it came after that: a call, message or meeting, and
 * an invite, by the lead's history; an invite sent while another still worked leaves no row
 * there, so the lead's own invite is asked too. Registered and paid by when the merchant did,
 * as the lead may be marked days later.
 */
async function readLeads(q: Queryable, month: string, people: string[], receivers: string[] = []): Promise<{ of: Map<string, Leads>; funnel: TeamFunnel }> {
  if (people.length + receivers.length === 0) return { of: new Map(), funnel: NO_FUNNEL };
  const { start, end } = monthBounds(month);
  const inMonth = sql`a.created_at >= ${start.toISOString()} AND a.created_at < ${end.toISOString()}`;
  const ids = sql`${`{${people.join(",")}}`}::uuid[]`;
  const holders = sql`${`{${receivers.map((id) => `member:${id}`).join(",")}}`}::text[]`;
  const contacts = sql.join(CONTACT_KINDS.filter((kind) => kind !== "note").map((kind) => sql`${kind}`), sql`, `);
  const today = cairoToday();
  const later = (what: SQL) => sql`EXISTS (SELECT 1 FROM ${salesLeadActivities} a WHERE a.lead_id = given.lead_id AND a.created_at > given.at AND ${what})`;
  const funnel = sql`(
    WITH given AS (
      SELECT a.lead_id, min(a.created_at) AS at FROM ${salesLeadActivities} a WHERE a.kind = 'assignment' AND a.to_value = ANY(${holders}) AND ${inMonth} GROUP BY 1),
    steps AS (
      SELECT payment.credited_at > given.at AS paid, merchant.registered_at > given.at AS registered,
             invite.sent_at > given.at OR ${later(sql`a.kind = 'system' AND a.to_value = 'invited'`)} AS invited, ${later(sql`a.kind IN (${contacts})`)} AS contacted
        FROM given JOIN ${salesLeads} l ON l.id = given.lead_id
        LEFT JOIN ${merchantInvites} invite ON invite.id = l.invite_id
        LEFT JOIN ${merchantAcquisitions} merchant ON merchant.merchant_account_id = l.merchant_account_id
        LEFT JOIN ${merchantFirstPayments} payment ON payment.merchant_account_id = l.merchant_account_id)
    SELECT jsonb_build_object('given', count(*), 'contacted', count(*) FILTER (WHERE contacted OR invited OR registered OR paid), 'invited', count(*) FILTER (WHERE invited OR registered OR paid),
                              'registered', count(*) FILTER (WHERE registered OR paid), 'paid', count(*) FILTER (WHERE paid)) FROM steps)`;
  const [row] = await q.execute<{ people: Record<string, Leads>; funnel: TeamFunnel | null }>(sql`
    WITH mine AS (
      SELECT ${salesLeads.ownerMemberId} AS id, count(*) AS open, count(*) FILTER (WHERE ${salesLeads.nextFollowUp} = ${today}) AS today, count(*) FILTER (WHERE ${salesLeads.nextFollowUp} < ${today}) AS late
        FROM ${salesLeads} WHERE ${salesLeads.ownerMemberId} = ANY(${ids}) AND ${isOpenLead} GROUP BY 1),
    called AS (
      SELECT a.actor_id AS id, count(DISTINCT a.lead_id) AS leads
        FROM ${salesLeadActivities} a WHERE a.actor_kind = 'member' AND a.actor_id = ANY(${ids}) AND a.kind IN (${contacts}) AND ${inMonth} GROUP BY 1)
    SELECT (SELECT coalesce(jsonb_object_agg(p.id, jsonb_build_object('open', coalesce(mine.open, 0), 'dueToday', coalesce(mine.today, 0), 'late', coalesce(mine.late, 0), 'contactedThisMonth', coalesce(called.leads, 0))), '{}')
              FROM unnest(${ids}) AS p (id) LEFT JOIN mine ON mine.id = p.id LEFT JOIN called ON called.id = p.id) AS people,
           ${receivers.length ? funnel : sql`NULL::jsonb`} AS funnel`);
  return { of: new Map(Object.entries(row!.people)), funnel: row!.funnel ?? NO_FUNNEL };
}

/**
 * A month of everybody whose manager this is today and who worked in it, by name. The manager's
 * own counts aren't in it. With the running month also who starts later (ruling D-10): they are in
 * no count. `not_found`: no team to read, or a month that hasn't started.
 */
export async function getTeamMonth(userId: string, month: string, q: Queryable = db): Promise<LeadResult<{ people: TeamPerson[]; later: LaterPerson[]; total: TeamTotal; funnel: TeamFunnel }>> {
  if (!isMonth(month)) return invalid("month");
  try {
    const team = await teamReach(userId, "team.performance", q);
    const running = cairoMonth(new Date());
    if (!team || month > running) return NOT_FOUND;
    const all = await readMonth(q, team, month);
    const rows = all.filter(({ record }) => isOfPerson(record));
    const idsOf = (months: PersonMonth[]) => months.map(({ person }) => person.id);
    // Leads may be given to somebody before their first month.
    const leads = await readLeads(q, month, idsOf(rows), idsOf(all));
    const people = rows.map((row) => personOf(row, leads.of.get(row.person.id)));
    const later = month < running ? [] : all.filter((row) => !rows.includes(row) && row.person.status !== "ended").map(({ person, record }) => ({ memberId: person.id, name: person.name, startsOn: record.periods[0]!.joinedOn }));
    return { ok: true, people, later, total: teamTotal(month, people.map((person) => person.month)), funnel: leads.funnel };
  } catch (error) {
    throw withoutValues(error);
  }
}

/** The months a manager can ask for, the newest first: from the first one that one of their people worked or was given a lead in, to the running one, which is there without people too. */
export async function listTeamMonths(userId: string, q: Queryable = db): Promise<LeadResult<{ months: string[] }>> {
  try {
    const team = await teamReach(userId, "team.performance", q);
    if (!team) return NOT_FOUND;
    // A lead given earlier than somebody's first month came after their record was made, so most people need no row of the history read.
    const [row] = await q.execute<{ first: string | null }>(sql`
      SELECT to_char(min(least(own.day, (given.at AT TIME ZONE 'Africa/Cairo')::date)), 'YYYY-MM') AS first
        FROM ${salesMembers}
       CROSS JOIN LATERAL (SELECT least(${salesMembers.joinedOn}, (SELECT min(p.joined_on) FROM ${salesMemberPeriods} p WHERE p.member_id = ${salesMembers.id})) AS day) own
       CROSS JOIN LATERAL (SELECT min(a.created_at) AS at FROM ${salesLeadActivities} a WHERE a.kind = 'assignment' AND a.to_value = 'member:' || ${salesMembers.id}
                             AND a.created_at >= ${salesMembers.createdAt} AND a.created_at < date_trunc('month', own.day::timestamp) AT TIME ZONE 'Africa/Cairo') given
       WHERE ${team}`);
    const running = cairoMonth(new Date());
    const first = row?.first ?? running;
    const months = [running];
    for (let month = first < FIRST_MONTH ? FIRST_MONTH : first; month < running; month = nextMonth(month)) months.splice(1, 0, month);
    return { ok: true, months };
  } catch (error) {
    throw withoutValues(error);
  }
}

/** The name of one of a manager's people, for a page that shows nothing else of them. Null for everybody else. */
export async function getTeamPersonName(userId: string, memberId: string, q: Queryable = db): Promise<string | null> {
  try {
    const team = isUuid(memberId) ? await teamReach(userId, "team.performance", q) : null;
    if (!team) return null;
    const [person] = await q.select({ name: salesMembers.name }).from(salesMembers).where(and(eq(salesMembers.id, memberId), team));
    return person?.name ?? null;
  } catch (error) {
    throw withoutValues(error);
  }
}

/** One of a manager's people: the running month, and every month they worked in, the newest first. */
export async function getTeamPerson(userId: string, memberId: string, q: Queryable = db): Promise<LeadResult<{ person: TeamPerson; months: MonthCounts[] }>> {
  try {
    const team = isUuid(memberId) ? await teamReach(userId, "team.performance", q) : null;
    if (!team) return NOT_FOUND;
    const running = cairoMonth(new Date());
    const rows = await readMonth(q, and(eq(salesMembers.id, memberId), team)!, running, { sinceJoining: true });
    const [current] = rows;
    if (!current) return NOT_FOUND;
    const leads = await readLeads(q, running, [current.person.id]);
    return { ok: true, person: personOf(current, leads.of.get(current.person.id)), months: rows.filter(({ record }) => isOfPerson(record)).map(({ record }) => monthCounts(record)) };
  } catch (error) {
    throw withoutValues(error);
  }
}
