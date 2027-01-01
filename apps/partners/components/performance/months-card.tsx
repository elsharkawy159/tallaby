import { getTranslations } from "next-intl/server";
import { ListRegion } from "@/components/list-link.client";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { Card } from "@/components/ui";
import { listHref } from "@/lib/list-query.lib";

/** The card around the months of one year, with the way to the other years. */
export async function MonthsCard({ path, year, years, body, label, actions, children }: { path: string; year: number; years: number[]; body?: string; label: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const t = await getTranslations("team.performance.months");
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-(--s-pad-card) max-[600px]:p-4 print:break-after-avoid">
        <div className="min-w-0">
          <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{t("ofYear", { year: String(year) })}</h2>
          {body && <p className="text-[13px] text-pretty text-(--s-subtle)">{body}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
        {years.length > 1 && (
          <TabRow current={String(year)} aria-label={t("years")} className="-mx-1 flex w-full gap-1.5 overflow-x-auto p-1 [scrollbar-width:none] print:hidden">
            {years.map((one) => (
              <TabLink key={one} href={listHref(path, { year: one })} current={one === year}>
                {String(one)}
              </TabLink>
            ))}
          </TabRow>
        )}
      </div>
      <ListRegion label={label}>{children}</ListRegion>
    </Card>
  );
}
