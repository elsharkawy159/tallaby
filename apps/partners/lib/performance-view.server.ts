/** An employee's own months for their page and their file (ROADMAP.md F-202d). Whose they are is found by the login alone. Server-only. */
import { listOwnMonths } from "@workspace/lib/sales/server";

const CHART_MONTHS = 12;

/** Months given the newest first: one year of them, the newest when `asked` has none, and the last twelve whatever the year. */
export function yearOf<Month extends { month: string }>(months: Month[], asked?: number) {
  const years = [...new Set(months.map(({ month }) => Number(month.slice(0, 4))))];
  const year = asked !== undefined && years.includes(asked) ? asked : years[0];
  return { latest: months.slice(0, CHART_MONTHS), years, year, months: year === undefined ? [] : months.filter(({ month }) => month.startsWith(`${year}-`)) };
}

/** Null for who has no such page. */
export async function performanceView(userId: string, asked?: number) {
  const answer = await listOwnMonths(userId);
  return answer.ok ? { all: answer.months, ...yearOf(answer.months, asked) } : null;
}
