import { Store, UserPlus, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { KpiKey, MonthCounts } from "@workspace/lib/sales";
import { Card, IconTile } from "@/components/ui";
import { formatNumber } from "@/lib/i18n/format.lib";
import { leftTo } from "./performance.lib";

const ICONS: Record<KpiKey, LucideIcon> = { registered: UserPlus, paying: Store };

/** One count of a month against its target: an employee's, or a whole team's. */
export async function Progress({ of: key, month, note }: { of: KpiKey; month: MonthCounts; note?: string }) {
  const [t, locale] = await Promise.all([getTranslations("team.performance"), getLocale()]);
  const { done, pending, target } = month[key];
  const left = leftTo(month[key]);
  const number = (value: number) => formatNumber(value, locale);
  return (
    <Card className="flex flex-col gap-2 p-(--s-pad-card) max-[600px]:p-3.5">
      <h3 className="m-0 flex items-center justify-between gap-2 text-[13px] font-semibold text-(--s-muted)">
        {t(`kpi.${key}`)}
        <IconTile icon={ICONS[key]} className="max-[400px]:hidden" />
      </h3>
      <p className="m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold text-(--s-ink)">{target === null ? number(done) : t("of", { done: number(done), target: number(target) })}</p>
      {target !== null && (
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-(--s-fill)">
          <i className="block h-full rounded-full bg-(--s-series-1)" style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
        </div>
      )}
      <p className="m-0 text-xs text-(--s-subtle)">{target === null ? t("noTarget") : left === 0 ? t("reached") : t("left", { left: number(left) })}</p>
      {pending > 0 && <p className="m-0 text-xs text-(--s-subtle)">{t("waitingCount", { waiting: number(pending) })}</p>}
      {note && <p className="m-0 text-xs text-(--s-subtle)">{note}</p>}
    </Card>
  );
}
