// @vitest-environment jsdom
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { teamTotal, type KpiCount, type MonthCounts, type TeamPerson } from "@workspace/lib/sales";
import en from "@/messages/en.json";

/** What a manager's page says of counts that have no target, or one for part of the month. */
vi.mock("next-intl/server", () => ({ getLocale: async () => "en", getTranslations: async (namespace: never) => createTranslator({ locale: "en", messages: en as never, namespace }) }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
import { PeopleTable } from "./people-table";
import { Progress } from "./progress";

const kpi = (done: number, target: number | null): KpiCount => ({ done, pending: 0, target });
const month = (registered: KpiCount, prorated = false): MonthCounts => ({ month: "2027-01", registered, paying: kpi(0, null), share: { days: prorated ? 1 : 31, of: 31, prorated } });
const textOf = (html: string) => {
  const page = document.createElement("div");
  page.innerHTML = html.replaceAll("</", " </");
  return page.textContent!.replace(/\s+/g, " ").trim();
};
const card = async (props: Parameters<typeof Progress>[0]) => renderToStaticMarkup(await Progress(props));

it("the team's target is held against those who have one, and the count stays everybody's", async () => {
  const total = teamTotal("2027-01", [month(kpi(20, 50)), month(kpi(40, null))]);
  const html = await card({ of: "registered", month: total, ofTarget: total.ofTarget.registered });
  expect(textOf(html)).toMatch(/^Registrations 60 20 of 50 by people who have a target 30 to go$/);
  expect(html).toContain("width:40%");
  const reached = teamTotal("2027-01", [month(kpi(50, 50)), month(kpi(1, null))]);
  expect(textOf(await card({ of: "registered", month: reached, ofTarget: reached.ofTarget.registered }))).toContain("Target reached");
  const all = teamTotal("2027-01", [month(kpi(20, 50)), month(kpi(40, 50))]);
  expect(textOf(await card({ of: "registered", month: all, ofTarget: all.ofTarget.registered }))).toBe("Registrations 60 of 100 40 to go");
});

it("a target for part of the month has its counts alone: no bar, no percentage, and not that it was reached", async () => {
  const html = await card({ of: "registered", month: month(kpi(10, 2), true), countsOnly: true });
  expect(textOf(html)).toBe("Registrations 10 of 2 Target for part of the month");
  expect(html).not.toContain("style=");
  expect(textOf(await card({ of: "registered", month: month(kpi(10, null), true), countsOnly: true }))).toBe("Registrations 10 No target");
});

it("the table says so too, beside people with a whole target and with none", () => {
  const person = (name: string, of: MonthCounts): TeamPerson => ({ memberId: name, name, avatarUrl: null, status: "active", month: of, leads: { open: 0, dueToday: 0, late: 0, contactedThisMonth: 0 } });
  const people = [person("Whole", month(kpi(10, 50))), person("Part", month(kpi(10, 2), true)), person("None", month(kpi(10, null)))];
  document.body.innerHTML = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" timeZone="Africa/Cairo" messages={en as never}>
      <PeopleTable people={people} sort="name_up" sortHref={() => "#"} />
    </NextIntlClientProvider>,
  );
  const cells = [...document.querySelectorAll("tbody tr")].map((row) => textOf(row.querySelectorAll("td, th")[1]!.innerHTML));
  expect(cells).toEqual(["Registrations 10 of 50 20%", "Registrations 10 of 2 Target for part of the month", "Registrations 10 No target"]);
});
