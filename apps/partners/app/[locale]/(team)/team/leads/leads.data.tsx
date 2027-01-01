import { CalendarCheck, Columns3, Contact, List, SearchX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import { can } from "@workspace/lib/sales";
import { INVITE_INDUSTRIES } from "@workspace/lib/sales/invites";
import { LEAD_SORTS, LEAD_STATUSES } from "@workspace/lib/sales/leads";
import type { TeamMember } from "@workspace/lib/sales/server";
import { cn } from "@workspace/ui/lib/utils";
import { FilterForm } from "@/components/filter-form.client";
import { LeadsBoard } from "@/components/leads/board-loader.client";
import { ManyLeads } from "@/components/leads/bulk.client";
import { LeadsSearch } from "@/components/leads/leads-search.client";
import { LeadsTable } from "@/components/leads/leads-table";
import { NotEmployed } from "@/components/leads/not-employed";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { Pager } from "@/components/pager";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { Button, Card, EmptyState, SelectInput } from "@/components/ui";
import { formatNumber } from "@/lib/i18n/format.lib";
import { boardView, leadsView, receiversOf } from "@/lib/leads-view.server";
import { listHref, type leadsQuery } from "@/lib/list-query.lib";
import { Link } from "@/i18n/navigation";

const PATH = "/team/leads";

export async function LeadsData({ member, userId, query }: { member: TeamMember; userId: string; query: ReturnType<typeof leadsQuery> }) {
  const [t, tIndustries, locale] = await Promise.all([getTranslations("team.leads"), getTranslations("team.invites.industries"), getLocale()]);
  const today = cairoToday();
  if (!member.employed) return <NotEmployed member={member} today={today} />;
  const hasTeam = can(member.role, "leads.team");
  const { view, layout, status, industry, sort } = query;
  const whose = hasTeam ? query.whose : undefined;
  const me = { id: member.id, userId };
  const shownView = view === "all" ? view : undefined;
  const choices = { view: shownView, whose, industry, sort: view === "all" ? sort : undefined };
  const columns = layout && (await boardView(me, { ...query, whose }));
  const [list, people] = layout ? [null, null] : await Promise.all([leadsView(me, { ...query, whose }), hasTeam ? receiversOf(me) : null]);
  const { tabs } = (columns ?? list)!;
  const total = list ? list.total : Object.values(columns!.board).reduce((sum, column) => sum + column.total, 0);
  // On a board every status has its column. A chosen one waits in the address for the list.
  const keep = { view: shownView, layout, status: layout && status };
  const filters = { status, industry, whose, sort: choices.sort };
  const isFiltered = Boolean((list && status) || industry);
  const number = (value: number) => formatNumber(value, locale);

  const region = (
    <ListRegion label={t("title")}>
      {total > 0 && columns ? (
        <LeadsBoard key={JSON.stringify(choices)} data={columns.board} filters={choices} today={today} withOwner={whose === "team"} first={status ?? "new"} />
      ) : total > 0 ? (
        <LeadsTable rows={list!.rows} today={today} withOwner={whose === "team"} />
      ) : isFiltered ? (
        <EmptyState icon={SearchX} title={t("empty.filtered.title")} description={t("empty.filtered.body")} action={<Way href={listHref(PATH, { view: shownView, layout, whose })}>{t("filters.clear")}</Way>} />
      ) : tabs.all === 0 ? (
        <EmptyState icon={Contact} title={t("empty.none.title")} description={t("empty.none.body")} />
      ) : (
        <EmptyState icon={CalendarCheck} title={t("empty.due.title")} description={t("empty.due.body")} action={<Way href={listHref(PATH, { view: "all", layout, whose })}>{t("empty.due.action")}</Way>} />
      )}
    </ListRegion>
  );
  const shown = (
    <Card>
      <div className="flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-3">
        <div className="flex items-center justify-between gap-3 max-[720px]:flex-col max-[720px]:items-stretch">
          <TabRow current={view} aria-label={t("tabs.label")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
            {(["due", "all"] as const).map((tab) => (
              <TabLink key={tab} href={listHref(PATH, { view: tab === "all" ? tab : undefined, layout, whose })} current={tab === view} count={number(tabs[tab])}>
                {t(`tabs.${tab}`)}
              </TabLink>
            ))}
          </TabRow>
          <nav aria-label={t("layout.label")} className="flex shrink-0 gap-0.5 self-start rounded-full border border-(--s-field) p-0.5">
            {([undefined, "board"] as const).map((one) => (
              <Link
                key={one ?? "list"}
                href={listHref(PATH, { ...choices, status, layout: one })}
                scroll={false}
                aria-current={one === layout ? "true" : undefined}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-(--s-muted) no-underline hover:text-(--s-ink) max-[600px]:h-9 [&_svg]:size-4", one === layout && "bg-(--s-fill) text-(--s-ink)")}
              >
                {one ? <Columns3 aria-hidden /> : <List aria-hidden />}
                {t(`layout.${one ?? "list"}`)}
              </Link>
            ))}
          </nav>
        </div>
        {(tabs[view] > 0 || isFiltered || hasTeam) && (
          <FilterForm path={PATH} values={filters} keep={keep} aria-label={t("filters.label")} className="flex flex-wrap items-center gap-2 max-[600px]:grid max-[600px]:grid-cols-2 [&_select]:min-w-[150px] max-[600px]:[&_select]:min-w-0">
            {hasTeam && (
              <SelectInput name="whose" defaultValue={whose ?? ""} aria-label={t("filters.whose")}>
                <option value="">{t("filters.mine")}</option>
                <option value="team">{t("filters.team")}</option>
              </SelectInput>
            )}
            {list && (
              <SelectInput name="status" defaultValue={status ?? ""} aria-label={t("filters.status")}>
                <option value="">{t("filters.anyStatus")}</option>
                {LEAD_STATUSES.filter((one) => list.counts[one] > 0 || one === status).map((one) => (
                  <option key={one} value={one}>
                    {t("filters.option", { name: t(`statuses.${one}`), count: number(list.counts[one]) })}
                  </option>
                ))}
              </SelectInput>
            )}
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
      {list ? (
        <ManyLeads key={JSON.stringify([keep, filters, query.page])} rows={list.rows.map(({ id, businessName, contactName, forgotten }) => ({ id, businessName, contactName, forgotten }))} people={people} today={today}>
          {region}
        </ManyLeads>
      ) : (
        region
      )}
      {list && <Pager path={PATH} filters={{ ...keep, ...filters }} page={list.page} pages={list.pages} />}
    </Card>
  );
  return tabs.all === 0 && !hasTeam ? (
    shown
  ) : (
    <LeadsSearch key={whose ?? "own"} team={whose === "team"} today={today}>
      {shown}
    </LeadsSearch>
  );
}

const Way = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Button asChild variant="outline" size="sm">
    <ListLink href={href}>{children}</ListLink>
  </Button>
);
