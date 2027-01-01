import { ArrowDown, ArrowUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { KpiKey, MonthCounts, TeamPerson } from "@workspace/lib/sales";
import { cn } from "@workspace/ui/lib/utils";
import { DataTable, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatNumber, formatPercent } from "@/lib/i18n/format.lib";
import { CountOfTarget } from "./months-table";
import { nextSort, reachedShare, sortedBy, type PeopleColumn, type PeopleSort } from "./people.lib";
import { PersonStatus } from "./person-status";

/** A manager's people in one month: counts against targets, and what each has to do now. `sortHref` is the address of the same page in another order. */
export function PeopleTable({ people, sort, sortHref }: { people: TeamPerson[]; sort: PeopleSort; sortHref: (sort: PeopleSort) => string }) {
  const [t, tCounts, locale] = [useTranslations("team.people"), useTranslations("team.performance"), useLocale()];
  const number = (value: number) => formatNumber(value, locale);
  const [sorted, direction] = sortedBy(sort);
  const column = (key: PeopleColumn, header: string, rest: Omit<Column<TeamPerson>, "key" | "header">): Column<TeamPerson> => {
    const Arrow = direction === "up" ? ArrowUp : ArrowDown;
    return {
      key,
      header,
      sorted: sorted !== key ? "none" : direction === "up" ? "ascending" : "descending",
      head: (
        <>
          <Link href={sortHref(nextSort(key, sort))} scroll={false} className={cn("inline-flex min-h-6 items-center gap-1 text-inherit no-underline hover:text-(--s-ink) max-[720px]:hidden", sorted === key && "text-(--s-ink)")}>
            {header}
            <Arrow aria-hidden className={cn("size-3.5", sorted !== key && "invisible")} />
          </Link>
          {/* On a phone the headings are only read out, and a menu sorts. */}
          <span className="min-[721px]:hidden">{header}</span>
        </>
      ),
      ...rest,
    };
  };
  const count = (month: MonthCounts, key: KpiKey) => (
    <span className="flex flex-col">
      <CountOfTarget {...month[key]} />
      <span className="text-xs text-(--s-subtle)">{month[key].target === null ? tCounts("noTarget") : month.share.prorated ? tCounts("partTarget") : formatPercent(reachedShare(month, key), locale)}</span>
    </span>
  );
  return (
    <DataTable
      label={t("list.title")}
      rows={people}
      rowKey={({ memberId }) => memberId}
      columns={[
        column("name", t("columns.name"), {
          phone: "wide",
          className: "max-w-[320px]",
          cell: ({ memberId, name, status }) => (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={`/team/people/${memberId}`} className="font-semibold text-(--s-link) [overflow-wrap:anywhere]">
                <bdi>{name}</bdi>
              </Link>
              <PersonStatus status={status} />
            </span>
          ),
        }),
        column("registered", tCounts("columns.registered"), { phone: "half", cell: ({ month }) => count(month, "registered") }),
        column("paying", tCounts("columns.paying"), { phone: "half", cell: ({ month }) => count(month, "paying") }),
        column("open", t("columns.open"), { phone: "half", className: "tabular-nums", cell: ({ leads }) => number(leads.open) }),
        column("late", t("columns.late"), { phone: "half", className: "tabular-nums", cell: ({ leads }) => number(leads.late) }),
      ]}
    />
  );
}
