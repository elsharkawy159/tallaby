import { History } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LEAD_HISTORY_MAX } from "@workspace/lib/sales/leads";
import { SectionCard } from "@/components/ui";
import { formatMoment, formatNumber } from "@/lib/i18n/format.lib";
import type { HistoryHolder, HistoryItem } from "./leads.lib";

/** What happened with a lead, the newest first. */
export function LeadHistory({ history }: { history: HistoryItem[] }) {
  const t = useTranslations("team.leads.history");
  const locale = useLocale();
  return (
    <SectionCard icon={History} title={t("title")} description={history.length >= LEAD_HISTORY_MAX ? t("newest", { count: formatNumber(LEAD_HISTORY_MAX, locale) }) : undefined}>
      {history.length === 0 ? (
        <p className="text-[13px] text-(--s-muted)">{t("empty")}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {history.map((item) => (
            <li key={item.id} className="flex flex-col gap-0.5 border-b border-(--s-line-soft) py-3 text-[13px] first:pt-0 last:border-b-0 last:pb-0">
              <b className="font-semibold text-(--s-ink) [overflow-wrap:anywhere]">
                <What item={item} />
              </b>
              {item.text && (
                <p dir="auto" className="text-start [overflow-wrap:anywhere] whitespace-pre-line text-(--s-text)">
                  {item.text}
                </p>
              )}
              <span className="text-xs text-(--s-subtle)">
                <Who by={item.by} /> · {formatMoment(item.createdAt, locale)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}

function What({ item: { kind, statuses, holders, fields } }: { item: HistoryItem }) {
  const t = useTranslations("team.leads");
  const locale = useLocale();
  if (statuses?.from && statuses.to) return t("history.status", { from: t(`statuses.${statuses.from}`), to: t(`statuses.${statuses.to}`) });
  if (holders) return t.rich("history.assignment", { from: () => <Holder who={holders.from} />, to: () => <Holder who={holders.to} /> });
  if (kind === "edit") return t("history.edit", { fields: new Intl.ListFormat(locale, { type: "conjunction" }).format(fields.map((field) => t(`fields.${field}`))) });
  if (kind === "status" || kind === "assignment" || kind === "system") return t("history.automatic");
  return t(`kinds.${kind}`);
}

function Holder({ who }: { who: HistoryHolder | null }) {
  const t = useTranslations("team.leads.history");
  if (!who) return t("nobody");
  if (who.you) return t(who.team ? "yourTeam" : "you");
  return <bdi>{who.team ? t("team", { name: who.name }) : who.name}</bdi>;
}

function Who({ by: { who, name } }: { by: HistoryItem["by"] }) {
  const t = useTranslations("team.leads.history");
  return who === "person" && name ? <bdi>{name}</bdi> : t(who);
}
