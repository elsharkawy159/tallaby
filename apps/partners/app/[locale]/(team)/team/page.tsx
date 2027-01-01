import type { Metadata } from "next";
import { CalendarDays, CirclePause, Hash, UserRoundX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { partnerLinkUrl } from "@workspace/lib/referrals";
import { cairoMonth, can } from "@workspace/lib/sales";
import type { TeamMember } from "@workspace/lib/sales/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { cn } from "@workspace/ui/lib/utils";
import { AuthHeading } from "@/components/auth/auth-parts";
import { CopyField, ShareLink } from "@/components/share-link.client";
import { LeadsToday } from "@/components/leads/leads-today";
import { NewestLeads } from "@/components/leads/newest-leads";
import { MonthsTable } from "@/components/performance/months-table";
import { ThisMonth } from "@/components/performance/this-month";
import { Button, Card, IconTile, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { PartnerSide } from "@/lib/auth/session.lib";
import { freshUserId, requireTeamHome } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import { performanceView } from "@/lib/performance-view.server";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireTeamHome();
  return { title: (await getTranslations("team"))("title") };
}

/** An employee's first page: who waits for them today, their month so far, their newest leads, and their own link and code. It comes as a whole, so nothing moves while it loads. */
export default async function TeamPage() {
  const { member, partner } = await requireTeamHome();
  if (member.status !== "active") return <Stopped member={member} partner={partner} />;
  const [t, locale, userId] = await Promise.all([getTranslations("team"), getLocale(), freshUserId()]);
  return (
    <PageContainer>
      <PageHeader title={t.rich("welcome", { name: () => <bdi>{member.name}</bdi> })} description={t(`roles.${member.role}`)} />
      {userId && can(member.role, "leads.own") && <LeadsToday member={member} userId={userId} />}
      {userId && can(member.role, "targets.own") && <ThisMonth userId={userId} />}
      {userId && member.employed && can(member.role, "leads.own") && <NewestLeads me={{ id: member.id, userId }} />}
      <ShareLink url={partnerLinkUrl(member.code, null, partnersOrigin())} title={t("link.title")} description={t("link.body", { date: formatDate(`${member.joinedOn}T12:00:00Z`, locale) })} />
      <SectionCard icon={Hash} title={t("code.title")} description={t("code.body")}>
        <CopyField value={member.code} label={t("code.title")} texts="team.code" />
      </SectionCard>
    </PageContainer>
  );
}

/** Paused, or left: what that means, who to ask, and the months that are over, only to read. */
async function Stopped({ member, partner }: { member: TeamMember; partner: PartnerSide | null }) {
  const [t, locale, userId] = await Promise.all([getTranslations("team"), getLocale(), freshUserId()]);
  const months = (userId && (await performanceView(userId))?.all) || [];
  return (
    <>
      <div className={cn("flex w-full flex-col gap-5", months.length === 0 && "mx-auto max-w-[520px]")}>
        {member.status === "paused" ? (
          <AuthHeading icon={CirclePause} tone="accent" title={t("paused.title")} subtitle={t("paused.body")} />
        ) : (
          <AuthHeading icon={UserRoundX} tone="neutral" title={t("ended.title")} subtitle={t("ended.body", { date: member.endedOn ? formatDate(`${member.endedOn}T12:00:00Z`, locale) : "—" })} />
        )}
        {partner && (
          <Button asChild size="wide" variant="solid" className="max-w-[520px]">
            <Link href={partner.href}>{t(partner.label)}</Link>
          </Button>
        )}
      </div>
      {months.length > 0 && (
        <Card data-print="wide">
          <div className="flex items-center gap-3 p-(--s-pad-card) max-[600px]:p-4">
            <IconTile icon={CalendarDays} />
            <div className="min-w-0">
              <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{t("performance.months.past")}</h2>
              <p className="text-[13px] text-pretty text-(--s-subtle)">{t("performance.months.body")}</p>
            </div>
          </div>
          <MonthsTable label={t("performance.months.past")} months={months} running={cairoMonth(new Date())} />
        </Card>
      )}
    </>
  );
}
