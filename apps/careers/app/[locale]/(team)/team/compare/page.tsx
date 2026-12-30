import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { say } from "@workspace/lib/careers";
import { compareApplications, type ApplicationRow } from "@workspace/lib/careers/server";
import { MatchCount, MatchIcon } from "@/components/team/matches";
import { Card, PageContainer, PageHeader, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";
import { answerText } from "@/lib/i18n/answer.lib";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { toUrlParams } from "@/lib/site/params.lib";
import { stageTone } from "@/lib/team/stage.lib";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team.compare");
  return { title: t("title") };
}

/** What each person answered, side by side and in the order they were picked. It names no winner. */
export default async function ComparePage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const [params, access, t, tColumns, tAnswer, locale] = await Promise.all([searchParams, requireAccess(), getTranslations("team.compare"), getTranslations("team.columns"), getTranslations("answer"), getLocale()]);
  const found = await compareApplications(access, (toUrlParams(params).get("ids") ?? "").split(","));
  if (!found) notFound();
  const { rows, questions } = found;
  const words = { yes: tAnswer("yes"), no: tAnswer("no"), other: tAnswer("other"), comma: tAnswer("comma") };
  const lines: { key: string; label: string; cell: (row: ApplicationRow) => React.ReactNode }[] = [
    { key: "stage", label: tColumns("stage"), cell: (row) => <StatusBadge tone={stageTone(row.stage.kind)}>{say(row.stage.name, locale)}</StatusBadge> },
    { key: "score", label: tColumns("score"), cell: (row) => row.score !== null && <b dir="ltr">{formatNumber(row.score, locale, { maximumFractionDigits: 0 })}%</b> },
    { key: "matches", label: tColumns("matches"), cell: (row) => row.matches.length > 0 && <MatchCount short matches={row.matches} /> },
    { key: "applied", label: tColumns("applied"), cell: (row) => formatDate(row.createdAt, locale) },
    ...questions
      .filter(({ type }) => type !== "info" && type !== "file")
      .map((question) => ({
        key: question.id,
        label: say(question.label, locale),
        cell: (row: ApplicationRow) => {
          const text = answerText(question, row.answers[question.id], words, locale);
          const result = row.matches.find(({ questionId }) => questionId === question.id)?.result;
          return (
            text && (
              <span className="flex flex-col items-start gap-1">
                <bdi className="[overflow-wrap:anywhere] whitespace-pre-wrap">{text}</bdi>
                {result && <MatchIcon result={result} />}
              </span>
            )
          );
        },
      })),
  ];
  return (
    <PageContainer>
      <PageHeader back={{ href: `/team/applications?job=${rows[0]!.jobId}`, label: t("back") }} title={t("title")} description={<bdi>{say(rows[0]!.job, locale)}</bdi>} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-(--s-line)">
              <td className="w-[180px] max-[600px]:w-[120px]" />
              {rows.map((row) => (
                <th key={row.id} scope="col" className="min-w-[150px] px-3 py-3 text-start">
                  <Link href={`/team/applications/${row.id}?job=${row.jobId}`} className="inline-flex min-h-9 items-center text-sm font-bold text-(--s-link) hover:underline">
                    <bdi className="[overflow-wrap:anywhere]">{row.name}</bdi>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map(({ key, label, cell }) => (
              <tr key={key} className="border-b border-(--s-line-soft) align-top last:border-b-0">
                <th scope="row" className="px-(--s-pad-card) py-3 text-start font-semibold text-(--s-subtle) max-[600px]:px-3">
                  <bdi>{label}</bdi>
                </th>
                {rows.map((row) => (
                  <td key={row.id} className="px-3 py-3 leading-[1.7] text-(--s-text)">
                    {cell(row) || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </PageContainer>
  );
}
