import type { Metadata } from "next";
import { ChevronLeft, UserRoundSearch } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import { LeadHistory } from "@/components/leads/lead-history";
import { LeadName, LeadStatusBadge, LeadStore } from "@/components/leads/lead-parts";
import { LeadWork } from "@/components/leads/lead-work.client";
import { Button, Card, EmptyState, Note, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import { leadView } from "@/lib/leads-view.server";

export const instant = false;

/** Never a lead's name: a title stays in the browser's history. */
export async function generateMetadata(): Promise<Metadata> {
  await requireMember("leads.own");
  return { title: (await getTranslations("team.leads.lead"))("title") };
}

/** One lead: how to reach them, what is known, and what happened. One that is somebody else's and one that isn't there look the same. */
export default async function TeamLeadPage({ params }: { params: Promise<{ leadId: string }> }) {
  const { member, userId } = await requireTeamLogin("leads.own");
  const [t, locale, { leadId }] = await Promise.all([getTranslations("team.leads"), getLocale(), params]);
  const view = await leadView({ id: member.id, userId }, leadId);
  const back = (
    <Link href="/team/leads" className="inline-flex min-h-8 w-fit items-center gap-1 text-[13px] font-semibold text-(--s-link)">
      <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("lead.back")}
    </Link>
  );
  if (!view) {
    return (
      <PageContainer>
        {back}
        <Card>
          <EmptyState
            icon={UserRoundSearch}
            title={<h1 className="text-sm">{t("lead.gone.title")}</h1>}
            description={t("lead.gone.body")}
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/team/leads?view=all">{t("lead.gone.action")}</Link>
              </Button>
            }
          />
        </Card>
      </PageContainer>
    );
  }
  // The browser gets the lead without its history, which is drawn here.
  const { history: happened, ...lead } = view;
  const dates = [t("lead.added", { date: formatDate(lead.createdAt, locale) }), lead.lastContactedAt && t("lead.lastContacted", { date: formatDate(lead.lastContactedAt, locale) })].filter(Boolean);
  const history = <LeadHistory history={happened} />;
  return (
    <PageContainer className={lead.forgotten ? undefined : "max-[1020px]:pb-20"}>
      <div className="flex flex-col gap-1">
        {back}
        <PageHeader
          title={<LeadName lead={lead} />}
          description={
            <>
              {lead.merchant && (
                <span className="block font-semibold text-(--s-text)">
                  <LeadStore merchant={lead.merchant} />
                </span>
              )}
              {!lead.mine && <span className="block">{lead.owner ? t.rich("lead.ownedBy", { name: () => <bdi>{lead.owner}</bdi> }) : t("nobody")}</span>}
              {dates.join(" · ")}
            </>
          }
          actions={<LeadStatusBadge status={lead.status} />}
        />
      </div>
      {lead.forgotten ? (
        <>
          <Note>{t("lead.forgotten")}</Note>
          {history}
        </>
      ) : (
        <>
          {lead.phoneOfMerchant && !lead.merchant && <Note tone="amber">{t("lead.phoneOfMerchant")}</Note>}
          <LeadWork lead={lead} today={cairoToday()}>
            {history}
          </LeadWork>
        </>
      )}
    </PageContainer>
  );
}
