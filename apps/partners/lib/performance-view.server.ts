/** An employee's own months for their page and their file (ROADMAP.md F-202d). Whose they are is found by the login alone. Server-only. */
import { listOwnMonths } from "@workspace/lib/sales/server";

const CHART_MONTHS = 12;

/** One year of months, the newest when `asked` has none, and the last twelve whatever the year. Null for who has no such page. */
export async function performanceView(userId: string, asked?: number) {
  const answer = await listOwnMonths(userId);
  if (!answer.ok) return null;
  const { months, years } = answer;
  const of = (year: number) => months.filter(({ month }) => month.startsWith(`${year}-`));
  const year = asked !== undefined && years.includes(asked) ? asked : years[0];
  return { all: months, latest: months.slice(0, CHART_MONTHS), years, year, months: year === undefined ? [] : of(year) };
}
