/**
 * An employee's own months, with their bonus (ROADMAP.md F-202d, phase 6). Who asks is found by
 * their login: no function here takes the id of an employee. Server-only.
 */
import { db, eq, salesMembers } from "@workspace/db";
import { withoutValues, type Queryable } from "../access.server";
import type { LeadResult } from "../leads/leads.lib";
import { cairoMonth } from "../month.lib";
import type { TeamMember } from "../session.server";
import { invalid, isMonth, NOT_FOUND, readMonth, viewerWho } from "./month.server";
import { isOfPerson, ownMonth, type OwnMonth } from "./performance.lib";

const viewerOf = (userId: string, q: Queryable) => viewerWho(userId, ["targets.own", "incentives.own"], q);

/** Somebody paused, or who left, reads only months that are over (ruling D-1); for how long after leaving is for `getTeamMember`. */
const reaches = (member: TeamMember, month: string, running: string) => (member.status === "active" ? month <= running : month < running);

/** One month of the person who asks. `not_found`: it hasn't started, they didn't work in it, or they have no access. */
export async function getOwnMonth(userId: string, month: string, q: Queryable = db): Promise<LeadResult<{ month: OwnMonth }>> {
  if (!isMonth(month)) return invalid("month");
  try {
    const member = await viewerOf(userId, q);
    if (!member || !reaches(member, month, cairoMonth(new Date()))) return NOT_FOUND;
    const [row] = await readMonth(q, eq(salesMembers.id, member.id), month);
    return row && isOfPerson(row.record) ? { ok: true, month: ownMonth(row.record) } : NOT_FOUND;
  } catch (error) {
    throw withoutValues(error);
  }
}

/** Every month of the person who asks, the newest first, or those of one year. `years`: all that have one, the newest first. */
export async function listOwnMonths(userId: string, { year }: { year?: number } = {}, q: Queryable = db): Promise<LeadResult<{ months: OwnMonth[]; years: number[] }>> {
  if (year !== undefined && !Number.isInteger(year)) return invalid("year");
  try {
    const member = await viewerOf(userId, q);
    if (!member) return NOT_FOUND;
    const running = cairoMonth(new Date());
    const rows = await readMonth(q, eq(salesMembers.id, member.id), running, { sinceJoining: true });
    const records = rows.map(({ record }) => record).filter((record) => reaches(member, record.month, running) && isOfPerson(record));
    const yearOf = (record: { month: string }) => Number(record.month.slice(0, 4));
    return { ok: true, months: records.filter((record) => year === undefined || yearOf(record) === year).map(ownMonth), years: [...new Set(records.map(yearOf))] };
  } catch (error) {
    throw withoutValues(error);
  }
}
