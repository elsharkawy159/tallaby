import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { fromPiastres } from "@workspace/lib/referrals";
import { cairoMonth } from "@workspace/lib/sales";
import { getTeamMember } from "@workspace/lib/sales/server";
import { toCsv } from "@workspace/lib/store-forms";
import { resolveLocale } from "@/i18n/routing";
import { bonusOf, hasTarget } from "@/components/performance/performance.lib";
import { freshUserId } from "@/lib/auth/session.server";
import { performanceView } from "@/lib/performance-view.server";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * A year of an employee's own months, for a spreadsheet. No layout stands before a route, so it asks
 * who is signed in by itself. The year is all it reads from the address; for everybody else, and
 * for a year without months, there is nothing here. A failure says so, and nothing else.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const gone = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });
  try {
    const userId = await freshUserId();
    const member = userId ? await getTeamMember(userId) : null;
    // Somebody paused, or who left, reads their months on /team and has no other page.
    if (!userId || member?.status !== "active") return gone();
    const asked = request.nextUrl.searchParams.get("year");
    const view = await performanceView(userId, asked === null ? undefined : Number(asked));
    if (!view?.year || (asked !== null && asked !== String(view.year))) return gone();
    const t = await getTranslations({ locale: resolveLocale((await params).locale), namespace: "team.performance" });
    const running = cairoMonth(new Date());
    const csv = toCsv(
      [t("csv.employee"), t("columns.month"), t("columns.state"), t("columns.registered"), t("csv.registeredTarget"), t("columns.paying"), t("csv.payingTarget"), t("csv.bonusRegistered"), t("csv.bonusPaying"), t("csv.extra"), t("csv.approved"), t("csv.waiting")],
      view.months.map((one) => {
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
    );
    return new NextResponse(csv, { headers: { ...NO_STORE, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="performance-${view.year}.csv"` } });
  } catch (error) {
    logServerError("sales", "performance export failed", {}, error);
    return new NextResponse("Unavailable", { status: 503, headers: NO_STORE });
  }
}
