"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChartColumn } from "lucide-react";
import { Note, SectionCard } from "@/components/seller-ui";
import { formatDate, formatNumber } from "@/lib/i18n/format";
import type { ChatPlan, TallabyChatProps } from "./tallaby-chat.dto";

/** Replies used and left this month, and this store's replies day by day. */
export function ChatUsage({ plan, days }: { plan: ChatPlan | null; days: TallabyChatProps["days"] }) {
  const t = useTranslations("tallabyChatApp.usage");
  return (
    <SectionCard icon={ChartColumn} title={t("title")} description={t("description")}>
      {plan && plan.limit > 0 && <MonthBar plan={plan} />}
      <DayBars days={days} />
      <Note>{t("free")}</Note>
    </SectionCard>
  );
}

function MonthBar({ plan: { used, limit, left, resetsAt } }: { plan: ChatPlan }) {
  const t = useTranslations("tallabyChatApp.usage");
  const locale = useLocale();
  const share = Math.min(100, (used / limit) * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <b className="text-(length:--s-fs-sub) text-(--s-ink)">{t("left", { count: left })}</b>
        <span className="text-[13px] text-(--s-subtle)">{t("used", { used: formatNumber(used, locale), limit: formatNumber(limit, locale) })}</span>
      </div>
      <div role="progressbar" aria-label={t("title")} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="h-2.5 overflow-hidden rounded-full bg-(--s-fill)">
        <i className="block h-full rounded-full bg-(--s-primary)" style={{ width: `${share}%` }} />
      </div>
      <p className="text-xs text-(--s-subtle)">
        {resetsAt && t("resets", { date: formatDate(resetsAt, locale, { day: "numeric", month: "long", timeZone: "Africa/Cairo" }) })} {t("shared")}
      </p>
    </div>
  );
}

function DayBars({ days }: { days: TallabyChatProps["days"] }) {
  const t = useTranslations("tallabyChatApp.usage");
  const locale = useLocale();
  const top = Math.max(1, ...days.map(({ replies }) => replies));
  const total = days.reduce((sum, { replies }) => sum + replies, 0);
  const dateOf = (day: string) => formatDate(`${day}T12:00:00`, locale, { day: "numeric", month: "short" });
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("days")}</span>
        <span className="text-[13px] text-(--s-subtle)">{t("total", { count: total })}</span>
      </figcaption>
      {total === 0 ? (
        <p className="py-8 text-center text-[13px] text-(--s-muted)">{t("none")}</p>
      ) : (
        <>
          <ol className="flex h-36 items-end gap-[3px] border-b border-(--s-line)">
            {days.map(({ day, replies }) => (
              <li key={day} title={`${dateOf(day)}: ${formatNumber(replies, locale)}`} className="group flex h-full min-w-0 flex-1 items-end">
                <span className="sr-only">{`${dateOf(day)}: ${formatNumber(replies, locale)}`}</span>
                <i aria-hidden className="block w-full rounded-t-sm bg-(--s-primary) opacity-85 group-hover:opacity-100" style={{ height: replies ? `max(3px, ${(replies / top) * 100}%)` : 0 }} />
              </li>
            ))}
          </ol>
          <div className="flex justify-between text-[11px] text-(--s-subtle)" aria-hidden>
            <span>{dateOf(days[0]!.day)}</span>
            <span>{t("most", { count: top })}</span>
            <span>{dateOf(days.at(-1)!.day)}</span>
          </div>
        </>
      )}
    </figure>
  );
}
