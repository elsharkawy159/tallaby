import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { readApplicationsQuery, say } from "@workspace/lib/careers";
import { exportApplications } from "@workspace/lib/careers/server";
import { toCsv } from "@workspace/lib/store-forms";
import { createSharedRateLimiter } from "@workspace/redis";
import { resolveLocale } from "@/i18n/routing";
import { currentAccess } from "@/lib/auth/session.server";
import { answerText } from "@/lib/i18n/answer.lib";

const downloads = createSharedRateLimiter({ name: "careers-export", limit: 20, windowMs: 60 * 60_000 });
const NO_STORE = { "Cache-Control": "private, no-store" };

/** One job's applications as they are filtered, for a spreadsheet. HR managers only; each export is written down. */
export async function GET(request: NextRequest) {
  const gone = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });
  try {
    const access = await currentAccess();
    if (!access || !(await downloads.consume(access.userId)).ok) return gone();
    const params = request.nextUrl.searchParams;
    const locale = resolveLocale(params.get("lang") ?? undefined);
    const list = await exportApplications(access, readApplicationsQuery(params));
    if (!list) return gone();
    const [t, tAnswer] = await Promise.all([getTranslations({ locale, namespace: "team.columns" }), getTranslations({ locale, namespace: "answer" })]);
    const words = { yes: tAnswer("yes"), no: tAnswer("no"), other: tAnswer("other"), comma: tAnswer("comma") };
    const questions = list.questions.filter(({ type }) => type !== "file" && type !== "info");
    const csv = toCsv(
      [t("name"), t("email"), t("phone"), t("stage"), t("applied"), t("recruiter"), t("score"), t("tags"), t("source"), ...questions.map(({ label }) => say(label, locale))],
      list.rows.map((row) => [
        row.name,
        row.email,
        row.phone,
        say(row.stage.name, locale),
        row.createdAt.slice(0, 10),
        row.recruiter,
        row.score === null ? "" : Math.round(row.score),
        row.tags.join(words.comma),
        row.source,
        // Plain numbers and dates, so a spreadsheet can count and sort them.
        ...questions.map((question) => row.answers[question.id]?.number ?? row.answers[question.id]?.date ?? answerText(question, row.answers[question.id], words, locale)),
      ]),
    );
    return new NextResponse(csv, { headers: { ...NO_STORE, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="applications.csv"' } });
  } catch (error) {
    logServerError("careers", "export failed", {}, error);
    return gone();
  }
}
