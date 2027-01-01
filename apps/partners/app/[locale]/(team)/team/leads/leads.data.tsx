import { CalendarCheck, CalendarClock, Contact, SearchX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import { can } from "@workspace/lib/sales";
import { INVITE_INDUSTRIES } from "@workspace/lib/sales/invites";
import { LEAD_SORTS, LEAD_STATUSES } from "@workspace/lib/sales/leads";
import type { TeamMember } from "@workspace/lib/sales/server";
import { FilterForm } from "@/components/filter-form.client";
import { LeadsSearch } from "@/components/leads/leads-search.client";
import { LeadsTable } from "@/components/leads/leads-table";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { Pager } from "@/components/pager";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { Button, Card, EmptyState, SelectInput } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { leadsView } from "@/lib/leads-view.server";
import { listHref, type leadsQuery } from "@/lib/list-query.lib";

const PATH = "/team/leads";

export async function LeadsData({ member, userId, query }: { member: TeamMember; userId: string; query: ReturnType<typeof leadsQuery> }) {
  const [t, tIndustries, locale] = await Promise.all([getTranslations("team.leads"), getTranslations("team.invites.industries"), getLocale()]);
  const today = cairoToday();
  if (!member.employed) {
    const starts = member.joinedOn > today;
    return (
      <Card>
        <EmptyState icon={CalendarClock} title={starts ? t("empty.start.title", { date: formatDate(`${member.joinedOn}T12:00:00Z`, locale) }) : t("empty.unavailable.title")} description={t(starts ? "empty.start.body" : "empty.unavailable.body")} />
      </Card>
    );
  }
  const hasTeam = can(member.role, "leads.team");
  const { view, status, industry, sort } = query;
  const whose = hasTeam ? query.whose : undefined;
  const { rows, total, counts, tabs, page, pages } = await leadsView({ id: member.id, userId }, { ...query, whose });
  const keep = { view: view === "all" ? view : undefined };
  const filters = { status, industry, whose, sort: view === "all" ? sort : undefined };
  const isFiltered = Boolean(status || industry);
  const number = (value: number) => formatNumber(value, locale);

  const list = (
    <Card>
      <div className="flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-3">
        <TabRow current={view} aria-label={t("tabs.label")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
          {(["due", "all"] as const).map((tab) => (
            <TabLink key={tab} href={listHref(PATH, { view: tab === "all" ? tab : undefined, whose })} current={tab === view} count={number(tabs[tab])}>
              {t(`tabs.${tab}`)}
            </TabLink>
          ))}
        </TabRow>
        {(tabs[view] > 0 || isFiltered || hasTeam) && (
          <FilterForm path={PATH} values={filters} keep={keep} aria-label={t("filters.label")} className="flex flex-wrap items-center gap-2 max-[600px]:grid max-[600px]:grid-cols-2 [&_select]:min-w-[150px] max-[600px]:[&_select]:min-w-0">
            {hasTeam && (
              <SelectInput name="whose" defaultValue={whose ?? ""} aria-label={t("filters.whose")}>
                <option value="">{t("filters.mine")}</option>
                <option value="team">{t("filters.team")}</option>
              </SelectInput>
            )}
            <SelectInput name="status" defaultValue={status ?? ""} aria-label={t("filters.status")}>
              <option value="">{t("filters.anyStatus")}</option>
              {LEAD_STATUSES.filter((one) => counts[one] > 0 || one === status).map((one) => (
                <option key={one} value={one}>
                  {t("filters.option", { name: t(`statuses.${one}`), count: number(counts[one]) })}
                </option>
              ))}
            </SelectInput>
            <SelectInput name="industry" defaultValue={industry ?? ""} aria-label={t("filters.industry")}>
              <option value="">{t("filters.anyIndustry")}</option>
              {INVITE_INDUSTRIES.map((one) => (
                <option key={one} value={one}>
                  {tIndustries(one)}
                </option>
              ))}
            </SelectInput>
            {view === "all" && (
              <SelectInput name="sort" defaultValue={sort ?? ""} aria-label={t("filters.sort")}>
                {LEAD_SORTS.map((one) => (
                  <option key={one} value={one === "newest" ? "" : one}>
                    {t(`sorts.${one}`)}
                  </option>
                ))}
              </SelectInput>
            )}
            <Button type="submit" variant="outline" className="h-(--s-h-field)">
              {t("filters.apply")}
            </Button>
          </FilterForm>
        )}
      </div>
      <ListRegion label={t("title")}>
        {total > 0 ? (
          <LeadsTable rows={rows} today={today} withOwner={whose === "team"} />
        ) : isFiltered ? (
          <EmptyState icon={SearchX} title={t("empty.filtered.title")} description={t("empty.filtered.body")} action={<Way href={listHref(PATH, { ...keep, whose })}>{t("filters.clear")}</Way>} />
        ) : tabs.all === 0 ? (
          <EmptyState icon={Contact} title={t("empty.none.title")} description={t("empty.none.body")} />
        ) : (
          <EmptyState icon={CalendarCheck} title={t("empty.due.title")} description={t("empty.due.body")} action={<Way href={listHref(PATH, { view: "all", whose })}>{t("empty.due.action")}</Way>} />
        )}
      </ListRegion>
      <Pager path={PATH} filters={{ ...keep, ...filters }} page={page} pages={pages} />
    </Card>
  );
  return tabs.all === 0 && !hasTeam ? (
    list
  ) : (
    <LeadsSearch key={whose ?? "own"} team={whose === "team"} today={today}>
      {list}
    </LeadsSearch>
  );
}

const Way = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Button asChild variant="outline" size="sm">
    <ListLink href={href}>{children}</ListLink>
  </Button>
);
