import { Fragment } from "react";
import { Download, UserRoundPlus, UsersRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import type { TeamMember } from "@workspace/lib/sales/server";
import { FilterForm } from "@/components/filter-form.client";
import { NotEmployed } from "@/components/leads/not-employed";
import { ListRegion } from "@/components/list-link.client";
import { Funnel } from "@/components/performance/funnel";
import { PeopleTable } from "@/components/performance/people-table";
import { PEOPLE_SORTS, sortPeople, withoutTarget, type PeopleSort } from "@/components/performance/people.lib";
import { Progress } from "@/components/performance/progress";
import { Button, Card, EmptyState, Note, SelectInput } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { formatDate, formatMonth } from "@/lib/i18n/format.lib";
import { listHref, type peopleQuery } from "@/lib/list-query.lib";
import { teamView } from "@/lib/people-view.server";

const PATH = "/team/people";
const FIRST_SORT: PeopleSort = "name_up";

export async function PeopleData({ member, userId, query }: { member: TeamMember; userId: string; query: ReturnType<typeof peopleQuery> }) {
  const [t, tCounts, locale, view] = await Promise.all([getTranslations("team.people"), getTranslations("team.performance"), getLocale(), teamView({ id: member.id, userId }, query.month)]);
  if (!view) return <NotEmployed of="people" member={member} today={cairoToday()} />;
  const { months, running, month, people, later, total, funnel, waiting } = view;
  const { sort } = query;
  const named = formatMonth(month, locale, "long");
  // The running month and the first order need nothing in the address.
  const inAddress = (one: PeopleSort) => ({ month: month === running ? undefined : month, sort: one === FIRST_SORT ? undefined : one });
  const without = (key: "registered" | "paying") => {
    const count = withoutTarget(people, key);
    return count > 0 ? t("total.withoutTarget", { count }) : undefined;
  };
  const title = month === running ? t("total.running") : t("total.title", { month: named });
  const starting = later.length > 0 && (
    <p className="m-0 border-t border-(--s-line-soft) p-(--s-pad-card) text-[13px] leading-[1.9] text-(--s-muted) max-[600px]:p-4">
      {t("later")}{" "}
      {later.map(({ memberId, name, startsOn }, at) => (
        <Fragment key={memberId}>
          {at > 0 && t("laterAnd")}
          <Link href={`/team/people/${memberId}`} className="font-semibold text-(--s-link) [overflow-wrap:anywhere]">
            <bdi>{name}</bdi>
          </Link>{" "}
          ({formatDate(`${startsOn}T12:00:00Z`, locale)})
        </Fragment>
      ))}
    </p>
  );
  return (
    <>
      {waiting > 0 && (
        <Note tone="amber" icon={UserRoundPlus}>
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {t("waiting.count", { count: waiting })}
            <Link href="/team/leads/assign" className="-my-1 py-1 font-semibold text-inherit underline">
              {t("waiting.assign")}
            </Link>
          </span>
        </Note>
      )}
      <FilterForm path={PATH} values={inAddress(sort)} aria-label={t("filters.label")} className="flex flex-wrap items-center gap-2 max-[600px]:grid max-[600px]:grid-cols-[1fr_auto] [&_select]:min-w-[190px] max-[600px]:[&_select]:min-w-0">
        {people.length > 1 && (
          // Where the table has no headings to press.
          <div className="max-[600px]:col-span-2 min-[721px]:hidden">
            <SelectInput name="sort" defaultValue={sort === FIRST_SORT ? "" : sort} aria-label={t("filters.sort")}>
              {PEOPLE_SORTS.map((one) => (
                <option key={one} value={one === FIRST_SORT ? "" : one}>
                  {t(`sorts.${one}`)}
                </option>
              ))}
            </SelectInput>
          </div>
        )}
        <SelectInput name="month" defaultValue={month === running ? "" : month} aria-label={t("filters.month")}>
          {months.map((one) => (
            <option key={one} value={one === running ? "" : one}>
              {one === running ? tCounts("chart.running", { month: formatMonth(one, locale, "long") }) : formatMonth(one, locale, "long")}
            </option>
          ))}
        </SelectInput>
        <Button type="submit" variant="outline" className="h-(--s-h-field)">
          {t("filters.apply")}
        </Button>
      </FilterForm>
      {people.length === 0 ? (
        <>
          {/* Leads may be given to somebody before their first month. */}
          {funnel.given > 0 && <Funnel funnel={funnel} month={named} />}
          <Card>
            <EmptyState icon={UsersRound} title={t("empty.none.title")} description={t("empty.none.body")} />
            {starting}
          </Card>
        </>
      ) : (
        <>
          <section aria-label={title} className="flex flex-col gap-3">
            <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{title}</h2>
            <div className="grid grid-cols-2 gap-3.5 max-[600px]:gap-2.5">
              <Progress of="registered" month={total} ofTarget={total.ofTarget.registered} note={without("registered")} />
              <Progress of="paying" month={total} ofTarget={total.ofTarget.paying} note={without("paying")} />
            </div>
            <Note>{t("total.notYou")}</Note>
          </section>
          <Funnel funnel={funnel} month={named} />
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-(--s-pad-card) max-[600px]:p-4">
              <div className="min-w-0">
                <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{t("list.title")}</h2>
                <p className="text-[13px] text-pretty text-(--s-subtle)">{t("list.body")}</p>
              </div>
              <Button asChild variant="mini" size="sm">
                {/* A file and not a page, so no `Link`: it would be fetched before anybody asks. */}
                <a href={listHref(localePath(`${PATH}/export`, resolveLocale(locale)), { month })} download>
                  <Download aria-hidden />
                  {t("list.download")}
                </a>
              </Button>
            </div>
            <ListRegion label={t("list.title")}>
              <PeopleTable people={sortPeople(people, sort, locale)} sort={sort} sortHref={(one) => listHref(PATH, inAddress(one))} />
            </ListRegion>
            {starting}
          </Card>
        </>
      )}
    </>
  );
}
