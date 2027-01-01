/**
 * A manager's team in counts (ROADMAP.md F-202d, phase 6; spec, section 5). A manager never gets a
 * colleague's money: whatever `readMonth` answers leaves this file only through `monthCounts`,
 * whose type has no amount. Server-only.
 */
import { and, db, eq, salesLeadActivities, salesLeads, salesMembers, sql } from "@workspace/db";
import { isUuid } from "../../admin/saas.lib";
import { cairoToday } from "../../products/preorder.lib";
import { withoutValues, type Queryable } from "../access.server";
import { CONTACT_KINDS, type LeadResult } from "../leads/leads.lib";
import { isOpenLead } from "../leads/reach.server";
import { cairoMonth, monthBounds } from "../month.lib";
import { invalid, isMonth, NOT_FOUND, readMonth, teamReach, type PersonMonth } from "./month.server";
import { isOfPerson, monthCounts, teamTotal, type MonthCounts, type TeamFunnel, type TeamPerson } from "./performance.lib";

type Leads = TeamPerson["leads"];
const NO_LEADS: Leads = { open: 0, dueToday: 0, late: 0, contactedThisMonth: 0 };
const NO_FUNNEL: TeamFunnel = { given: 0, contacted: 0, invited: 0, registered: 0, paid: 0 };

const personOf = ({ person, record }: PersonMonth, leads: Leads = NO_LEADS): TeamPerson => ({
  memberId: person.id, name: person.name, avatarUrl: person.avatarUrl, status: person.status, month: monthCounts(record), leads,
});

/**
 * The leads of these people: what each has to do now and whom they contacted in the month, and the
 * funnel of what they were given in it. One query. A lead an employee added themself was given by
 * nobody. Contacted: a call, message or meeting, or any step after it, as somebody may register
 * from a link alone.
 */
async function readLeads(q: Queryable, memberIds: string[], month: string): Promise<{ of: Map<string, Leads>; funnel: TeamFunnel }> {
  if (memberIds.length === 0) return { of: new Map(), funnel: NO_FUNNEL };
  const { start, end } = monthBounds(month);
  const inMonth = sql`a.created_at >= ${start.toISOString()} AND a.created_at < ${end.toISOString()}`;
  const ids = sql`${`{${memberIds.join(",")}}`}::uuid[]`;
  const holders = sql`${`{${memberIds.map((id) => `member:${id}`).join(",")}}`}::text[]`;
  const contacts = sql.join(CONTACT_KINDS.filter((kind) => kind !== "note").map((kind) => sql`${kind}`), sql`, `);
  const today = cairoToday();
  const [row] = await q.execute<{ people: Record<string, Leads>; funnel: TeamFunnel }>(sql`
    WITH mine AS (
      SELECT ${salesLeads.ownerMemberId} AS id, count(*) AS open, count(*) FILTER (WHERE ${salesLeads.nextFollowUp} = ${today}) AS today, count(*) FILTER (WHERE ${salesLeads.nextFollowUp} < ${today}) AS late
        FROM ${salesLeads} WHERE ${salesLeads.ownerMemberId} = ANY(${ids}) AND ${isOpenLead} GROUP BY 1),
    called AS (
      SELECT a.actor_id AS id, count(DISTINCT a.lead_id) AS leads
        FROM ${salesLeadActivities} a WHERE a.actor_kind = 'member' AND a.actor_id = ANY(${ids}) AND a.kind IN (${contacts}) AND ${inMonth} GROUP BY 1),
    steps AS (
      SELECT l.status = 'paid' AS paid, l.status IN ('registered', 'paid') AS registered, l.last_contacted_at IS NOT NULL AS contacted,
             l.status = 'invited' OR EXISTS (SELECT 1 FROM ${salesLeadActivities} i WHERE i.lead_id = l.id AND i.kind = 'system' AND i.to_value = 'invited') AS invited
        FROM ${salesLeads} l WHERE l.id IN (SELECT a.lead_id FROM ${salesLeadActivities} a WHERE a.kind = 'assignment' AND a.to_value = ANY(${holders}) AND ${inMonth}))
    SELECT (SELECT coalesce(jsonb_object_agg(p.id, jsonb_build_object('open', coalesce(mine.open, 0), 'dueToday', coalesce(mine.today, 0), 'late', coalesce(mine.late, 0), 'contactedThisMonth', coalesce(called.leads, 0))), '{}')
              FROM unnest(${ids}) AS p (id) LEFT JOIN mine ON mine.id = p.id LEFT JOIN called ON called.id = p.id) AS people,
           (SELECT jsonb_build_object('given', count(*), 'contacted', count(*) FILTER (WHERE contacted OR invited OR registered), 'invited', count(*) FILTER (WHERE invited OR registered),
                                      'registered', count(*) FILTER (WHERE registered), 'paid', count(*) FILTER (WHERE paid)) FROM steps) AS funnel`);
  return { of: new Map(Object.entries(row!.people)), funnel: row!.funnel };
}

/**
 * A month of everybody whose manager this is today and who worked in it, by name. The manager's
 * own counts aren't in it. `not_found`: no team to read, or a month that hasn't started.
 */
export async function getTeamMonth(userId: string, month: string, q: Queryable = db): Promise<LeadResult<{ people: TeamPerson[]; total: MonthCounts; funnel: TeamFunnel }>> {
  if (!isMonth(month)) return invalid("month");
  try {
    const team = await teamReach(userId, "team.performance", q);
    if (!team || month > cairoMonth(new Date())) return NOT_FOUND;
    const rows = (await readMonth(q, team, month)).filter(({ record }) => isOfPerson(record));
    const leads = await readLeads(q, rows.map(({ person }) => person.id), month);
    const people = rows.map((row) => personOf(row, leads.of.get(row.person.id)));
    return { ok: true, people, total: teamTotal(month, people.map((person) => person.month)), funnel: leads.funnel };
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
    const leads = await readLeads(q, [current.person.id], running);
    return { ok: true, person: personOf(current, leads.of.get(current.person.id)), months: rows.filter(({ record }) => isOfPerson(record)).map(({ record }) => monthCounts(record)) };
  } catch (error) {
    throw withoutValues(error);
  }
}
