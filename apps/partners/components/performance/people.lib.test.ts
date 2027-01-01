import { expect, it } from "vitest";
import type { KpiCount, TeamPerson } from "@workspace/lib/sales";
import { nextSort, PEOPLE_SORTS, sortPeople, withoutTarget } from "./people.lib";

const kpi = (done: number, target: number | null): KpiCount => ({ done, pending: 0, target });
const person = (name: string, registered: KpiCount, paying: KpiCount, open = 0, late = 0, prorated = false): TeamPerson => ({
  memberId: name, name, avatarUrl: null, status: "active",
  month: { month: "2027-01", registered, paying, share: { days: prorated ? 1 : 31, of: 31, prorated } },
  leads: { open, dueToday: 0, late, contactedThisMonth: 0 },
});
const people = [
  person("Ziad", kpi(10, 50), kpi(5, 10), 3, 1),
  person("Aya", kpi(20, null), kpi(1, null), 9, 0),
  person("Mona", kpi(8, 10), kpi(0, 20), 3, 4),
  person("Basma", kpi(30, null), kpi(4, 4), 0, 0),
];
const names = (sort: (typeof PEOPLE_SORTS)[number], locale = "en") => sortPeople(people, sort, locale).map(({ name }) => name);

it("goes by the share of the target that was reached, and who has none comes last both ways", () => {
  expect(names("registered_down")).toEqual(["Mona", "Ziad", "Basma", "Aya"]);
  expect(names("registered_up")).toEqual(["Ziad", "Mona", "Aya", "Basma"]);
  expect(names("paying_down")).toEqual(["Basma", "Ziad", "Mona", "Aya"]);
  expect(names("paying_up")).toEqual(["Mona", "Ziad", "Basma", "Aya"]);
});

it("who has a target for part of the month comes after those with a whole one and before those with none, by their counts", () => {
  const team = [...people, person("Hany", kpi(10, 2), kpi(0, 1), 0, 0, true), person("Dina", kpi(3, 2), kpi(6, 1), 0, 0, true)];
  const order = (sort: (typeof PEOPLE_SORTS)[number]) => sortPeople(team, sort, "en").map(({ name }) => name);
  expect(order("registered_down")).toEqual(["Mona", "Ziad", "Hany", "Dina", "Basma", "Aya"]);
  expect(order("registered_up")).toEqual(["Ziad", "Mona", "Dina", "Hany", "Aya", "Basma"]);
  expect(order("paying_down")).toEqual(["Basma", "Ziad", "Mona", "Dina", "Hany", "Aya"]);
});

it("goes by leads and late follow-ups, the same number by name", () => {
  expect(names("open_down")).toEqual(["Aya", "Mona", "Ziad", "Basma"]);
  expect(names("late_up")).toEqual(["Aya", "Basma", "Ziad", "Mona"]);
});

it("goes by name, in Arabic too, and leaves the list it was given as it is", () => {
  expect(names("name_up")).toEqual(["Aya", "Basma", "Mona", "Ziad"]);
  expect(names("name_down")).toEqual(["Ziad", "Mona", "Basma", "Aya"]);
  const arabic = ["يارا", "أحمد", "إبراهيم", "باسم"].map((name) => person(name, kpi(0, 1), kpi(0, 1)));
  expect(sortPeople(arabic, "name_up", "ar").map(({ name }) => name)).toEqual(["إبراهيم", "أحمد", "باسم", "يارا"]);
  expect(people[0]!.name).toBe("Ziad");
});

it("a heading sorts the useful way first, and the other way when pressed again", () => {
  expect(nextSort("registered", "name_up")).toBe("registered_down");
  expect(nextSort("registered", "registered_down")).toBe("registered_up");
  expect(nextSort("name", "registered_up")).toBe("name_up");
  expect(nextSort("name", "name_up")).toBe("name_down");
});

it("counts who has no target, for each of the two counts", () => {
  expect([withoutTarget(people, "registered"), withoutTarget(people, "paying")]).toEqual([2, 1]);
});
