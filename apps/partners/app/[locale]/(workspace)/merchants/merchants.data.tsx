import { Search, SearchX, Store } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { listPartnerMerchants, PARTNER_PAGE_SIZE, type PartnerMerchant } from "@workspace/lib/partners/server";
import { planName } from "@workspace/lib/plans";
import { toPiastres } from "@workspace/lib/referrals";
import { cn } from "@workspace/ui/lib/utils";
import { FilterForm } from "@/components/filter-form.client";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { MerchantName, StageBadge } from "@/components/merchant-parts";
import { Pager } from "@/components/pager";
import { TabRow } from "@/components/tab-row.client";
import { Button, Card, DataTable, EmptyState, Note, TextInput, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDate, formatEgp, formatNumber } from "@/lib/i18n/format.lib";
import { emptyMerchants, listHref, pageOf, STAGES, type merchantsQuery } from "@/lib/list-query.lib";

const PATH = "/merchants";

/** The partner's merchants: tabs by stage, a search, and the list. */
export async function MerchantsData({ partnerId, query }: { partnerId: string; query: ReturnType<typeof merchantsQuery> }) {
  const { stage, search } = query;
  const [t, tStages, locale, { rows, counts, total, found }] = await Promise.all([getTranslations("merchants"), getTranslations("stages"), getLocale(), listPartnerMerchants(partnerId, query)]);
  if (total === 0 && !stage && !search) {
    return (
      <Card>
        <EmptyState
          icon={Store}
          title={t("empty.title")}
          description={t("empty.body")}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/overview">{t("empty.action")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const egp = (amount: string) => formatEgp(toPiastres(amount), locale);
  const empty = emptyMerchants({ stage, search, found });
  const columns: Column<PartnerMerchant>[] = [
    {
      key: "name",
      header: t("columns.name"),
      phone: "title",
      cell: (row) => (
        <>
          <MerchantName name={row.name} />
          <span className="block text-xs text-(--s-subtle)">{t(row.published ? "published" : "notPublished")}</span>
        </>
      ),
    },
    { key: "stage", header: t("columns.stage"), phone: "end", cell: (row) => <StageBadge stage={row.stage} notCounted={row.notCounted} /> },
    { key: "plan", header: t("columns.plan"), phone: "third", cell: (row) => planName(row.plan) },
    { key: "signedUp", header: t("columns.signedUp"), phone: "third", className: "whitespace-nowrap", cell: (row) => formatDate(row.signedUpAt, locale) },
    { key: "trialEnd", header: t("columns.trialEnd"), phone: "third", className: "whitespace-nowrap", cell: (row) => formatDate(row.trialEndsAt, locale) },
    { key: "paid", header: t("columns.paid"), phone: "third", className: "whitespace-nowrap", cell: (row) => egp(row.totalPaid) },
    {
      key: "commission",
      header: t("columns.commission"),
      phone: "third",
      className: "whitespace-nowrap",
      cell: (row) =>
        toPiastres(row.commission) ? (
          <Link href={listHref("/commissions", { merchantId: row.id })} aria-label={t("seeCommissions", { amount: egp(row.commission), merchant: row.name || tStages("unnamed") })} className="font-semibold text-(--s-link)">
            {egp(row.commission)}
          </Link>
        ) : (
          egp(row.commission)
        ),
    },
    { key: "daysLeft", header: t("columns.daysLeft"), phone: "third", className: "whitespace-nowrap", cell: (row) => (row.notCounted ? null : row.earningDaysLeft ? t("daysLeft", { days: row.earningDaysLeft }) : t("yearEnded")) },
  ];

  return (
    <Card>
      <div className="flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-3">
        <TabRow current={stage ?? "all"} aria-label={t("tabs")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
          {(["all", ...STAGES] as const).map((tab) => {
            const current = tab === (stage ?? "all");
            return (
              <Link
                key={tab}
                href={listHref(PATH, { stage: tab === "all" ? undefined : tab, search })}
                scroll={false}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "inline-flex h-(--s-h-tab) shrink-0 items-center gap-1.5 rounded-full border border-(--s-field) px-3.5 text-[13px] font-semibold text-(--s-muted) no-underline transition-colors duration-150 hover:text-(--s-ink) max-[600px]:h-10",
                  current && "border-transparent bg-(--s-solid) text-(--s-solid-fg) hover:text-(--s-solid-fg)",
                )}
              >
                {tab === "all" ? t("all") : tStages(tab)}
                <span className={cn("text-xs font-medium", !current && "text-(--s-subtle)")}>{formatNumber(counts[tab], locale)}</span>
              </Link>
            );
          })}
        </TabRow>
        <FilterForm path={PATH} values={{ search }} keep={{ stage }} aria-label={t("search")} className="flex gap-2">
          <TextInput type="search" name="search" defaultValue={search} maxLength={100} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} className="max-w-[340px] min-w-0" />
          <Button type="submit" variant="outline" className="h-(--s-h-field)">
            <Search aria-hidden />
            {t("search")}
          </Button>
        </FilterForm>
        {rows.some(({ notCounted }) => notCounted) && <Note>{t("notCountedNote")}</Note>}
      </div>
      <ListRegion label={t("title")}>
        {total === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t(`${empty}.title`, { search: search ?? "" })}
            description={t(`${empty}.body`)}
            action={
              <Button asChild variant="outline" size="sm">
                {empty === "notInStage" ? <ListLink href={listHref(PATH, { search })}>{t("notInStage.action")}</ListLink> : <ListLink href={PATH}>{t("showAll")}</ListLink>}
              </Button>
            }
          />
        ) : (
          <DataTable label={t("title")} columns={columns} rows={rows} />
        )}
      </ListRegion>
      <Pager path={PATH} filters={{ stage, search }} {...pageOf(query.page, total, PARTNER_PAGE_SIZE)} />
    </Card>
  );
}
