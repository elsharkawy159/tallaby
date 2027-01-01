import type { KpiKey, MonthCounts, TeamPerson } from "@workspace/lib/sales";
import { hasTarget } from "./performance.lib";

/* A manager's people in order (F-202d). Counts only: nobody's money reaches these pages. */

export const PEOPLE_COLUMNS = ["name", "registered", "paying", "open", "late"] as const;
export type PeopleColumn = (typeof PEOPLE_COLUMNS)[number];
export type PeopleSort = `${PeopleColumn}_${"up" | "down"}`;
export const PEOPLE_SORTS = PEOPLE_COLUMNS.flatMap((column): PeopleSort[] => [`${column}_up`, `${column}_down`]);

export const sortedBy = (sort: PeopleSort) => sort.split("_") as [PeopleColumn, "up" | "down"];

/** What a press on a heading sorts by: names from the first letter, numbers from the highest, and then the other way. */
export function nextSort(column: PeopleColumn, now: PeopleSort): PeopleSort {
  const first = column === "name" ? "up" : "down";
  return now === `${column}_${first}` ? `${column}_${first === "up" ? "down" : "up"}` : `${column}_${first}`;
}

/** What the targets of a month are for, or null without any. One for a few days says nothing as a percentage (ruling D-9). */
export const targetCovers = (month: MonthCounts) => (!hasTarget(month) ? null : month.share.prorated ? "part" : "whole");

/** How much of a target for the whole month is reached, or null without one. */
export const reachedShare = (month: MonthCounts, key: KpiKey) => (month[key].target === null || month.share.prorated ? null : month[key].done / month[key].target);

/** First who can be held against a whole month's target, then who has one for part of it, then who has none. */
const rankOf = (month: MonthCounts, key: KpiKey) => (month[key].target === null ? 2 : month.share.prorated ? 1 : 0);

/** Both counts go by the share of the target that is reached. Who has no share to go by comes last both ways, by the count. The same value goes by name. */
export function sortPeople(people: TeamPerson[], sort: PeopleSort, locale: string): TeamPerson[] {
  const [column, direction] = sortedBy(sort);
  const sign = direction === "up" ? 1 : -1;
  const { compare } = new Intl.Collator(locale);
  const byName = (one: TeamPerson, other: TeamPerson) => compare(one.name, other.name);
  if (column === "name") return people.toSorted((one, other) => sign * byName(one, other));
  if (column === "open" || column === "late") return people.toSorted((one, other) => sign * (one.leads[column] - other.leads[column]) || byName(one, other));
  return people.toSorted((one, other) => {
    const value = ({ month }: TeamPerson) => reachedShare(month, column) ?? month[column].done;
    return rankOf(one.month, column) - rankOf(other.month, column) || sign * (value(one) - value(other)) || byName(one, other);
  });
}

/** How many add to a count of the team, and nothing to its target. */
export const withoutTarget = (people: TeamPerson[], key: KpiKey) => people.filter(({ month }) => month[key].target === null).length;
