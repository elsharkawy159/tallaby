import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { can } from "@workspace/lib/sales";
import { sortPeople, targetCovers } from "@/components/performance/people.lib";
import { resolveLocale } from "@/i18n/routing";
import { csvFile } from "@/lib/csv-file.server";
import { teamView } from "@/lib/people-view.server";

/**
 * One month of a manager's team, for a spreadsheet: counts and targets, never an amount. The month
 * is all it reads from the address; for everybody else, and for a month nobody worked in, there is
 * nothing here.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  return csvFile("team export", async (member, userId) => {
    if (!can(member.role, "team.performance")) return null;
    const asked = request.nextUrl.searchParams.get("month");
    const view = await teamView({ id: member.id, userId }, asked ?? undefined);
    if (!view || view.people.length === 0 || (asked !== null && asked !== view.month)) return null;
    const locale = resolveLocale((await params).locale);
    const [t, tCounts] = await Promise.all([getTranslations({ locale, namespace: "team.people" }), getTranslations({ locale, namespace: "team.performance" })]);
    return {
      name: `team-${view.month}`,
      head: [t("csv.employee"), t("csv.status"), tCounts("columns.month"), t("csv.state"), t("csv.registered"), tCounts("csv.registeredTarget"), t("csv.paying"), tCounts("csv.payingTarget"), t("csv.covers")],
      rows: sortPeople(view.people, "name_up", locale).map(({ name, status, month }) => {
        const covers = targetCovers(month);
        return [
          name,
          t(`status.${status}`),
          view.month,
          tCounts(view.month === view.running ? "state.running" : "state.open"),
          month.registered.done,
          month.registered.target,
          month.paying.done,
          month.paying.target,
          covers && t(`csv.${covers}`),
        ];
      }),
    };
  });
}
