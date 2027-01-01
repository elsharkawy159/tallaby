import { Filter } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { TeamFunnel } from "@workspace/lib/sales";
import { SectionCard } from "@/components/ui";
import { formatNumber, formatPercent } from "@/lib/i18n/format.lib";

const STEPS = ["given", "contacted", "invited", "registered", "paid"] as const;

/** How far the leads given in a month have come. Each step holds the ones after it. Every bar has its number beside it, so there is nothing to hover. */
export async function Funnel({ funnel, month }: { funnel: TeamFunnel; month: string }) {
  const [t, locale] = await Promise.all([getTranslations("team.people.funnel"), getLocale()]);
  const share = (count: number) => count / funnel.given;
  return (
    <SectionCard icon={Filter} title={t("title", { month })} description={t("body")}>
      {funnel.given === 0 ? (
        <p className="m-0 text-[13px] text-(--s-muted)">{t("empty")}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {STEPS.map((step) => (
            <li key={step} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-(--s-text)">{t(`steps.${step}`)}</span>
                <span className="whitespace-nowrap tabular-nums">
                  <b className="font-bold text-(--s-ink)">{formatNumber(funnel[step], locale)}</b>
                  {step !== "given" && <span className="ms-2 inline-block min-w-12 text-end text-(--s-subtle)">{formatPercent(share(funnel[step]), locale)}</span>}
                </span>
              </span>
              <span aria-hidden className="h-2.5 overflow-hidden rounded-[4px] bg-(--s-fill)">
                <i className="block h-full rounded-e-[4px] bg-(--s-series-1)" style={{ width: `${share(funnel[step]) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}
