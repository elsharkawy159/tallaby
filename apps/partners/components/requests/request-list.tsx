import { Inbox } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { MyRequest } from "@workspace/lib/sales";
import { Pager } from "@/components/pager";
import { DataTable, EmptyState, StatusBadge, type BadgeTone, type Column } from "@/components/ui";
import { formatMoment } from "@/lib/i18n/format.lib";

const TONES: Record<MyRequest["state"], BadgeTone> = { asked: "info", given: "success", refused: "muted", closed: "muted" };

/** When an employee asked and the answer, never what they typed: see `MyRequest`. */
export async function RequestList({ rows, page, pages }: { rows: MyRequest[]; page: number; pages: number }) {
  const [t, locale] = await Promise.all([getTranslations("team.requests"), getLocale()]);
  if (!rows.length) return <EmptyState icon={Inbox} title={t("empty.title")} description={t("empty.body")} />;
  const columns: (Column<MyRequest> | false)[] = [
    { key: "asked", header: t("columns.asked"), phone: "title", className: "whitespace-nowrap", cell: ({ askedAt }) => <span className="font-semibold text-(--s-ink)">{formatMoment(askedAt, locale)}</span> },
    { key: "state", header: t("columns.state"), phone: "end", cell: ({ state }) => <StatusBadge tone={TONES[state]}>{t(`states.${state}`)}</StatusBadge> },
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
