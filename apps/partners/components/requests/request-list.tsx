import { Inbox } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { MyRequest } from "@workspace/lib/sales";
import { Pager } from "@/components/pager";
import { DataTable, EmptyState, StatusBadge, type BadgeTone, type Column } from "@/components/ui";
import { formatDate } from "@/lib/i18n/format.lib";

const TONES: Record<MyRequest["state"], BadgeTone> = { asked: "info", given: "success", refused: "muted" };

/** What an employee asked for, as they typed it, and the answer. */
export async function RequestList({ rows, page, pages }: { rows: MyRequest[]; page: number; pages: number }) {
  const [t, locale] = await Promise.all([getTranslations("team.requests"), getLocale()]);
  if (!rows.length) return <EmptyState icon={Inbox} title={t("empty.title")} description={t("empty.body")} />;
  const columns: (Column<MyRequest> | false)[] = [
    {
      key: "merchant",
      header: t("columns.merchant"),
      phone: "title",
      cell: ({ merchant, reason }) => (
        <div className="min-w-0 min-[721px]:max-w-[340px]">
          <bdi className="font-semibold text-(--s-ink) [overflow-wrap:anywhere]">{merchant}</bdi>
          <p className="line-clamp-3 text-xs whitespace-pre-line text-(--s-subtle) [overflow-wrap:anywhere]" title={reason}>
            <bdi>{reason}</bdi>
          </p>
        </div>
      ),
    },
    { key: "state", header: t("columns.state"), phone: "end", cell: ({ state }) => <StatusBadge tone={TONES[state]}>{t(`states.${state}`)}</StatusBadge> },
    { key: "asked", header: t("columns.asked"), phone: "half", className: "whitespace-nowrap", cell: ({ askedAt }) => formatDate(askedAt, locale) },
    { key: "decided", header: t("columns.decided"), phone: "half", className: "whitespace-nowrap", cell: ({ decidedAt }) => decidedAt && formatDate(decidedAt, locale) },
    rows.some(({ answer }) => answer) && {
      key: "answer",
      header: t("columns.answer"),
      phone: "wide",
      cell: ({ answer }) =>
        answer && (
          <p className="whitespace-pre-line [overflow-wrap:anywhere] min-[721px]:max-w-[300px]">
            <bdi>{answer}</bdi>
          </p>
        ),
    },
  ];
  return (
    <>
      <DataTable label={t("list")} columns={columns.filter((column) => column !== false)} rows={rows} rowKey={(row) => row.id} />
      <Pager path="/team/requests" filters={{}} page={page} pages={pages} />
    </>
  );
}
