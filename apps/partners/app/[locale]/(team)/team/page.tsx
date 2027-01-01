import type { Metadata } from "next";
import { CirclePause, Hash, UserRoundX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { partnerLinkUrl } from "@workspace/lib/referrals";
import { can } from "@workspace/lib/sales";
import type { TeamMember } from "@workspace/lib/sales/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AuthHeading } from "@/components/auth/auth-parts";
import { CopyField, ShareLink } from "@/components/share-link.client";
import { LeadsToday } from "@/components/leads/leads-today";
import { Button, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { PartnerSide } from "@/lib/auth/session.lib";
import { freshUserId, requireTeamHome } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireTeamHome();
  return { title: (await getTranslations("team"))("title") };
}

/** An employee's first page: who waits for them today, and their own link and code. */
export default async function TeamPage() {
  const { member, partner } = await requireTeamHome();
  if (member.status !== "active") return <Stopped member={member} partner={partner} />;
  const [t, locale, userId] = await Promise.all([getTranslations("team"), getLocale(), freshUserId()]);
  return (
    <PageContainer>
      <PageHeader title={t.rich("welcome", { name: () => <bdi>{member.name}</bdi> })} description={t(`roles.${member.role}`)} />
      {userId && can(member.role, "leads.own") && <LeadsToday member={member} userId={userId} />}
      <ShareLink url={partnerLinkUrl(member.code, null, partnersOrigin())} title={t("link.title")} description={t("link.body", { date: formatDate(`${member.joinedOn}T12:00:00Z`, locale) })} />
      <SectionCard icon={Hash} title={t("code.title")} description={t("code.body")}>
        <CopyField value={member.code} label={t("code.title")} texts="team.code" />
      </SectionCard>
    </PageContainer>
  );
}

/** Paused, or left: what that means and who to ask. */
async function Stopped({ member, partner }: { member: TeamMember; partner: PartnerSide | null }) {
  const [t, locale] = await Promise.all([getTranslations("team"), getLocale()]);
  return (
    <>
      {member.status === "paused" ? (
        <AuthHeading icon={CirclePause} tone="accent" title={t("paused.title")} subtitle={t("paused.body")} />
      ) : (
        <AuthHeading icon={UserRoundX} tone="neutral" title={t("ended.title")} subtitle={t("ended.body", { date: member.endedOn ? formatDate(`${member.endedOn}T12:00:00Z`, locale) : "—" })} />
      )}
      {partner && (
        <Button asChild size="wide" variant="solid">
          <Link href={partner.href}>{t(partner.label)}</Link>
        </Button>
      )}
    </>
  );
}
