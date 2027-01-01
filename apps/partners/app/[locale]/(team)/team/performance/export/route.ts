import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { fromPiastres } from "@workspace/lib/referrals";
import { cairoMonth } from "@workspace/lib/sales";
import { resolveLocale } from "@/i18n/routing";
import { bonusOf, hasTarget } from "@/components/performance/performance.lib";
import { csvFile } from "@/lib/csv-file.server";
import { performanceView } from "@/lib/performance-view.server";

/**
 * A year of an employee's own months, for a spreadsheet. The year is all it reads from the address;
 * for everybody else, and for a year without months, there is nothing here.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  return csvFile("performance export", async (member, userId) => {
    const asked = request.nextUrl.searchParams.get("year");
    const view = await performanceView(userId, asked === null ? undefined : Number(asked));
    if (!view?.year || (asked !== null && asked !== String(view.year))) return null;
    const t = await getTranslations({ locale: resolveLocale((await params).locale), namespace: "team.performance" });
    const running = cairoMonth(new Date());
    return {
      name: `performance-${view.year}`,
      head: [t("csv.employee"), t("columns.month"), t("columns.state"), t("columns.registered"), t("csv.registeredTarget"), t("columns.paying"), t("csv.payingTarget"), t("csv.bonusRegistered"), t("csv.bonusPaying"), t("csv.extra"), t("csv.approved"), t("csv.waiting")],
      rows: view.months.map((one) => {
        const money = hasTarget(one) ? one.money : null;
        return [
          member.name,
          one.month,
          t(one.month === running ? "state.running" : "state.open"),
          one.registered.done,
          one.registered.target,
          one.paying.done,
          one.paying.target,
          ...[bonusOf(one, "registered"), bonusOf(one, "paying"), money?.extra, money?.approved, money?.pending].map((piastres) => (piastres == null ? "" : fromPiastres(piastres))),
        ];
      }),
    };
  });
}
