import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { can } from "@workspace/lib/sales";
import { getTeamMember } from "@workspace/lib/sales/server";
import { toCsv } from "@workspace/lib/store-forms";
import { sortPeople } from "@/components/performance/people.lib";
import { resolveLocale } from "@/i18n/routing";
import { freshUserId } from "@/lib/auth/session.server";
import { teamView } from "@/lib/people-view.server";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * One month of a manager's team, for a spreadsheet: counts and targets, never an amount. No layout
 * stands before a route, so it asks who is signed in by itself. The month is all it reads from the
 * address; for everybody else, and for a month nobody worked in, there is nothing here.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const gone = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });
  try {
    const userId = await freshUserId();
    const member = userId ? await getTeamMember(userId) : null;
    if (!userId || member?.status !== "active" || !can(member.role, "team.performance")) return gone();
    const asked = request.nextUrl.searchParams.get("month");
    const view = await teamView({ id: member.id, userId }, asked ?? undefined);
    if (!view || view.people.length === 0 || (asked !== null && asked !== view.month)) return gone();
    const locale = resolveLocale((await params).locale);
    const [t, tCounts] = await Promise.all([getTranslations({ locale, namespace: "team.people" }), getTranslations({ locale, namespace: "team.performance" })]);
    const csv = toCsv(
      [tCounts("csv.employee"), t("csv.status"), tCounts("columns.month"), t("csv.state"), tCounts("columns.registered"), tCounts("csv.registeredTarget"), tCounts("columns.paying"), tCounts("csv.payingTarget")],
      sortPeople(view.people, "name_up", locale).map(({ name, status, month: { registered, paying } }) => [
        name,
        t(`status.${status}`),
        view.month,
        tCounts(view.month === view.running ? "state.running" : "state.open"),
        registered.done,
        registered.target,
        paying.done,
        paying.target,
      ]),
    );
    return new NextResponse(csv, { headers: { ...NO_STORE, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="team-${view.month}.csv"` } });
  } catch (error) {
    logServerError("sales", "team export failed", {}, error);
    return gone();
  }
}
