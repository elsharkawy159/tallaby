import { Inbox, SearchX, UsersRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { cairoToday } from "@workspace/lib/products/preorder";
import { INVITE_INDUSTRIES } from "@workspace/lib/sales/invites";
import { LEAD_SORTS, LEAD_STATUSES } from "@workspace/lib/sales/leads";
import type { TeamMember } from "@workspace/lib/sales/server";
import { FilterForm } from "@/components/filter-form.client";
import { ManyLeads } from "@/components/leads/bulk.client";
import type { LeadReceiver } from "@/components/leads/leads.lib";
import { LeadsTable } from "@/components/leads/leads-table";
import { NotEmployed } from "@/components/leads/not-employed";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { Pager } from "@/components/pager";
import { Button, Card, DataTable, EmptyState, SectionCard, SelectInput, type Column } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { assignView } from "@/lib/leads-view.server";
import { listHref, type leadsQuery } from "@/lib/list-query.lib";

const PATH = "/team/leads/assign";

export async function AssignData({ member, userId, query }: { member: TeamMember; userId: string; query: ReturnType<typeof leadsQuery> }) {
  const [t, tAssign, tIndustries, locale] = await Promise.all([getTranslations("team.leads"), getTranslations("team.leads.assign"), getTranslations("team.invites.industries"), getLocale()]);
  const today = cairoToday();
  const view = member.employed ? await assignView({ id: member.id, userId }, query) : null;
  if (!view) return <NotEmployed member={member} today={today} />;
  const { people, rows, total, counts, page, pages } = view;
  const { status, industry, sort } = query;
  const filters = { status, industry, sort };
  const isFiltered = Boolean(status || industry);
  const number = (value: number) => formatNumber(value, locale);
  const columns: Column<LeadReceiver>[] = [
    {
      key: "name",
      header: tAssign("name"),
      phone: "title",
      cell: ({ name, you, startsOn }) => (
        <>
          <bdi className="font-semibold [overflow-wrap:anywhere]">{you ? tAssign("you", { name }) : name}</bdi>
          {startsOn && <span className="block text-xs text-(--s-subtle)">{tAssign("starts", { date: formatDate(`${startsOn}T12:00:00Z`, locale) })}</span>}
        </>
      ),
    },
    { key: "open", header: tAssign("openLeads"), phone: "half", cell: ({ open }) => number(open) },
    { key: "overdue", header: tAssign("overdue"), phone: "half", cell: ({ overdue }) => <span className={cn(overdue > 0 && "font-semibold text-destructive")}>{number(overdue)}</span> },
  ];

  return (
    <>
      <SectionCard icon={UsersRound} title={tAssign("people")} description={tAssign("peopleBody")} className="gap-3">
        <div className="-mx-(--s-pad-card) -mb-(--s-pad-card) overflow-hidden rounded-b-(--s-r-card) max-[600px]:-mx-4 max-[600px]:-mb-4">
          <DataTable label={tAssign("people")} columns={columns} rows={people} />
        </div>
      </SectionCard>
      <Card>
        <div className="flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-3">
          <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{tAssign("leads")}</h2>
          {(total > 0 || isFiltered) && (
            <FilterForm path={PATH} values={filters} aria-label={t("filters.label")} className="flex flex-wrap items-center gap-2 max-[600px]:grid max-[600px]:grid-cols-2 [&_select]:min-w-[150px] max-[600px]:[&_select]:min-w-0">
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
              <SelectInput name="sort" defaultValue={sort ?? ""} aria-label={t("filters.sort")}>
                {LEAD_SORTS.map((one) => (
                  <option key={one} value={one === "newest" ? "" : one}>
                    {t(`sorts.${one}`)}
                  </option>
                ))}
              </SelectInput>
              <Button type="submit" variant="outline" className="h-(--s-h-field)">
                {t("filters.apply")}
              </Button>
            </FilterForm>
          )}
        </div>
        <ManyLeads key={JSON.stringify([filters, query.page])} only rows={rows.map(({ id, businessName, contactName, forgotten }) => ({ id, businessName, contactName, forgotten }))} people={people} today={today}>
          <ListRegion label={tAssign("leads")}>
            {total > 0 ? (
              <LeadsTable rows={rows} today={today} withOwner={false} />
            ) : isFiltered ? (
              <EmptyState
                icon={SearchX}
                title={t("empty.filtered.title")}
                description={t("empty.filtered.body")}
                action={
                  <Button asChild variant="outline" size="sm">
                    <ListLink href={listHref(PATH, {})}>{t("filters.clear")}</ListLink>
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={Inbox} title={tAssign("empty.title")} description={tAssign("empty.body")} />
            )}
          </ListRegion>
        </ManyLeads>
        <Pager path={PATH} filters={filters} page={page} pages={pages} />
      </Card>
    </>
  );
}
