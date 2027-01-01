import type { KpiKey, TeamPerson } from "@workspace/lib/sales";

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

/** How much of a target is reached, or null without one. */
export const reachedShare = ({ done, target }: TeamPerson["month"][KpiKey]) => (target === null ? null : done / target);

/** Both counts go by the share of the target that is reached: who has none comes last both ways. The same value goes by name. */
export function sortPeople(people: TeamPerson[], sort: PeopleSort, locale: string): TeamPerson[] {
  const [column, direction] = sortedBy(sort);
  const sign = direction === "up" ? 1 : -1;
  const { compare } = new Intl.Collator(locale);
  const byName = (one: TeamPerson, other: TeamPerson) => compare(one.name, other.name);
  if (column === "name") return people.toSorted((one, other) => sign * byName(one, other));
  if (column === "open" || column === "late") return people.toSorted((one, other) => sign * (one.leads[column] - other.leads[column]) || byName(one, other));
  return people.toSorted((one, other) => {
    const [a, b] = [one.month[column], other.month[column]];
    const [shareA, shareB] = [reachedShare(a), reachedShare(b)];
    if (shareA === null || shareB === null) return Number(shareA === null) - Number(shareB === null) || sign * (a.done - b.done) || byName(one, other);
    return sign * (shareA - shareB) || byName(one, other);
  });
}

/** How many add to a count of the team, and nothing to its target. */
export const withoutTarget = (people: TeamPerson[], key: KpiKey) => people.filter(({ month }) => month[key].target === null).length;
