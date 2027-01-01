import { SearchX, Store } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import { can, SALES_MERCHANT_STAGES } from "@workspace/lib/sales";
import type { TeamMember } from "@workspace/lib/sales/server";
import { NotEmployed } from "@/components/leads/not-employed";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { Pager } from "@/components/pager";
import { Segments } from "@/components/segments";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { TeamMerchantsSearch } from "@/components/team-merchants/merchants-search.client";
import { TeamMerchantsTable } from "@/components/team-merchants/merchants-table";
import { Button, Card, EmptyState } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/i18n/format.lib";
import { listHref, type teamMerchantsQuery } from "@/lib/list-query.lib";
import { merchantsView } from "@/lib/team-merchants-view.server";

const PATH = "/team/merchants";

/** `person`: the name of who `whose` is, for a manager who looks at one of their people. */
export async function TeamMerchantsData({ member, userId, query, person }: { member: TeamMember; userId: string; query: ReturnType<typeof teamMerchantsQuery>; person?: string }) {
  const [t, tList, locale, view] = await Promise.all([getTranslations("team.merchants"), getTranslations("merchants"), getLocale(), member.employed ? merchantsView(userId, query) : null]);
  if (!view) return <NotEmployed of="merchants" member={member} today={cairoToday()} />;
  const { stage, whose } = query;
  const { rows, counts, page, pages } = view;
  const ways = can(member.role, "merchants.team") && (
    <Segments
      label={t("whose.label")}
      items={[
        { href: PATH, text: t("whose.mine"), current: !whose },
        { href: listHref(PATH, { whose: "team" }), text: t("whose.team"), current: whose === "team" },
        ...(person ? [{ href: listHref(PATH, { whose }), text: person, current: true }] : []),
      ]}
    />
  );
  if (counts.all === 0) {
    return (
      <>
        {ways}
        <Card>
          <EmptyState
            icon={Store}
            title={t("empty.none.title")}
            description={t(person ? "empty.person" : whose ? "empty.team" : "empty.none.body")}
            action={
              !whose && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/team/invites">{t("empty.none.action")}</Link>
                </Button>
              )
            }
          />
        </Card>
      </>
    );
  }
  return (
    <>
      {ways}
      <TeamMerchantsSearch key={whose ?? "own"} whose={whose} person={person}>
        <Card>
          <div className="p-(--s-pad-card) max-[600px]:p-3">
            <TabRow current={stage ?? "all"} aria-label={t("tabs")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
              {([undefined, ...SALES_MERCHANT_STAGES] as const).map((tab) => (
                <TabLink key={tab ?? "all"} href={listHref(PATH, { stage: tab, whose })} current={tab === stage} count={formatNumber(counts[tab ?? "all"], locale)}>
                  {tab ? t(`stages.${tab}`) : t("all")}
                </TabLink>
              ))}
            </TabRow>
          </div>
          <ListRegion label={t("title")}>
            {rows.length > 0 ? (
              <TeamMerchantsTable rows={rows} team={whose !== undefined} />
            ) : (
              <EmptyState
                icon={SearchX}
                title={tList("noneInStage.title")}
                description={tList("noneInStage.body")}
                action={
                  <Button asChild variant="outline" size="sm">
                    <ListLink href={listHref(PATH, { whose })}>{tList("showAll")}</ListLink>
                  </Button>
                }
              />
            )}
          </ListRegion>
          <Pager path={PATH} filters={{ stage, whose }} page={page} pages={pages} />
        </Card>
      </TeamMerchantsSearch>
    </>
  );
}
