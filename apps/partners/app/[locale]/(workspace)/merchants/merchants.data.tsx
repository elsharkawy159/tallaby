import { Search, SearchX, Store } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { customerWhatsAppUrl } from "@workspace/lib/customers";
import { listPartnerMerchants, PARTNER_PAGE_SIZE, type PartnerMerchant } from "@workspace/lib/partners/server";
import { planName } from "@workspace/lib/plans";
import { toPiastres } from "@workspace/lib/referrals";
import type { InviteGroup } from "@workspace/lib/sales/invites";
import { listInvites } from "@workspace/lib/sales/server";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { FilterForm } from "@/components/filter-form.client";
import { CancelInvite } from "@/components/invite/cancel-invite.client";
import { InviteDialog, type Ways } from "@/components/invite/invite-dialog.client";
import { InviteList } from "@/components/invite/invite-list";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { MerchantName, StageBadge } from "@/components/merchant-parts";
import { Pager } from "@/components/pager";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { Button, Card, DataTable, EmptyState, Note, TextInput, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDate, formatEgp, formatNumber, formatRate } from "@/lib/i18n/format.lib";
import { emptyMerchants, listHref, pageOf, STAGES, type merchantsQuery } from "@/lib/list-query.lib";

const PATH = "/merchants";

type Props = {
  partnerId: string;
  /** The partner's own percentage, for a merchant who signs up now. */
  percent: number;
  query: ReturnType<typeof merchantsQuery>;
  invitesQuery: { show: InviteGroup; page: number };
  /** For inviting again. Null while this partner can't invite. */
  ways: Ways | null;
  mayCancel: boolean;
};

/** The partner's merchants: tabs by stage, a search, and the list. One more tab holds their invites, who are no merchants yet and count in no other tab. */
export async function MerchantsData({ partnerId, percent, query, invitesQuery, ways, mayCancel }: Props) {
  const { search } = query;
  const onInvites = query.stage === "invited";
  const stage = query.stage === "invited" ? undefined : query.stage;
  const [t, tStages, tList, locale, { rows, counts, total, found }, invites] = await Promise.all([
    getTranslations("merchants"),
    getTranslations("stages"),
    getTranslations("invite.list"),
    getLocale(),
    listPartnerMerchants(partnerId, { ...query, stage }),
    listInvites({ kind: "partner", id: partnerId }, { page: onInvites ? invitesQuery.page : 1, state: invitesQuery.show }),
  ]);
  const hasInvites = invites.counts.waiting + invites.counts.ended > 0;
  const nobody = (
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
  );
  const isEmpty = total === 0 && !stage && !search;
  // Somebody who only invited so far still needs the tabs.
  if (isEmpty && !onInvites && !hasInvites) return <Card>{nobody}</Card>;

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
    {
      key: "phone",
      header: t("columns.phone"),
      phone: "half",
      className: "whitespace-nowrap",
      // Only while the merchant allows it: the row has no number otherwise.
      cell: ({ phone, name }) =>
        phone && (
          <a
            href={customerWhatsAppUrl(phone.replace(/\D/g, ""))}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("contact", { merchant: name || tStages("unnamed"), phone })}
            className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-(--s-link)"
          >
            <WhatsAppIcon aria-hidden className="size-4 shrink-0" />
            <bdi dir="ltr">{phone}</bdi>
          </a>
        ),
    },
    { key: "source", header: t("columns.source"), phone: "half", cell: ({ source }) => source && <bdi className="[overflow-wrap:anywhere]">{source}</bdi> },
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
    {
      key: "daysLeft",
      header: t("columns.daysLeft"),
      phone: "third",
      className: "whitespace-nowrap",
      cell: (row) =>
        row.notCounted ? null : row.earningDaysLeft ? (
          <>
            {t("daysLeft", { days: row.earningDaysLeft })}
            {/* Only where it isn't the percentage the other pages say. */}
            {row.percent !== percent && <span className="block text-xs text-(--s-subtle)">{t("ownRate", { rate: formatRate(row.percent) })}</span>}
          </>
        ) : (
          t("yearEnded")
        ),
    },
  ];

  return (
    <Card>
      <div className="flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-3">
        <TabRow current={query.stage ?? "all"} aria-label={t("tabs")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
          {(["all", ...STAGES] as const).map((tab) => (
            <TabLink key={tab} href={listHref(PATH, { stage: tab === "all" ? undefined : tab, search })} current={tab === (query.stage ?? "all")} count={formatNumber(counts[tab], locale)}>
              {tab === "all" ? t("all") : tStages(tab)}
            </TabLink>
          ))}
          <TabLink href={listHref(PATH, { stage: "invited" })} current={onInvites} count={formatNumber(invites.counts.waiting, locale)}>
            {t("invited")}
          </TabLink>
        </TabRow>
        {onInvites ? (
          invitesQuery.show === "waiting" && <Note>{tList("notMerchants")}</Note>
        ) : (
          <FilterForm path={PATH} values={{ search }} keep={{ stage }} aria-label={t("search")} className="flex gap-2">
            <TextInput type="search" name="search" defaultValue={search} maxLength={100} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} className="max-w-[340px] min-w-0" />
            <Button type="submit" variant="outline" className="h-(--s-h-field)">
              <Search aria-hidden />
              {t("search")}
            </Button>
          </FilterForm>
        )}
        {!onInvites && rows.some(({ notCounted }) => notCounted) && <Note>{t("notCountedNote")}</Note>}
      </div>
      {onInvites ? (
        <InviteList
          invites={invites}
          query={invitesQuery}
          path={PATH}
          keep={{ stage: "invited" }}
          actions={mayCancel ? { cancel: (props) => <CancelInvite {...props} />, again: ways ? (props) => <InviteDialog place="again" ways={ways} {...props} /> : null } : null}
        />
      ) : (
        <>
          <ListRegion label={t("title")}>
            {isEmpty ? (
              nobody
            ) : total === 0 ? (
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
        </>
      )}
    </Card>
  );
}
