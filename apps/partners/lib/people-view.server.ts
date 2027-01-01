/**
 * What a manager's pages and file show of their people (ROADMAP.md F-202d). The functions of
 * @workspace/lib/sales/server decide whom they reach, and their answers hold counts and targets
 * only: nobody's money. Null everywhere: this login has no such team or person. Server-only.
 */
import { getTeamMonth, getTeamPerson, leadCounts, listLeads, listTeamMonths } from "@workspace/lib/sales/server";
import type { Me } from "./leads-view.server";
import { yearOf } from "./performance-view.server";

const viewer = ({ userId }: Me) => ({ kind: "member", userId }) as const;

/** One month of the team, the running one when `asked` isn't one of theirs, and how many leads nobody has. */
export async function teamView(me: Me, asked?: string) {
  const list = await listTeamMonths(me.userId);
  if (!list.ok) return null;
  const { months } = list;
  const running = months[0]!;
  const month = asked !== undefined && months.includes(asked) ? asked : running;
  const [answer, waiting] = await Promise.all([getTeamMonth(me.userId, month), leadCounts(viewer(me), { ownerId: "none" })]);
  if (!answer.ok) return null;
  const { people, total, funnel } = answer;
  return { months, running, month, people, total, funnel, waiting: waiting.all };
}

/** One person: every month of one year, the last twelve, and their leads by status. */
export async function personView(me: Me, memberId: string, asked?: number) {
  const answer = await getTeamPerson(me.userId, memberId);
  if (!answer.ok) return null;
  const { counts } = await listLeads(viewer(me), { ownerId: answer.person.memberId, page: 1, size: 1 });
  return { person: answer.person, statuses: counts, ...yearOf(answer.months, asked) };
}

/** The name of one of their people, for a list of that person's leads or merchants. */
export async function personName(userId: string, memberId: string): Promise<string | null> {
  const answer = await getTeamPerson(userId, memberId);
  return answer.ok ? answer.person.name : null;
}
