import type { Metadata } from "next";
import { LockKeyhole, Mail } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { INVITE_DAYS } from "@workspace/lib/sales/invites";
import { listInvites } from "@workspace/lib/sales/server";
import { CancelTeamInvite } from "@/components/invite/cancel-invite.client";
import { InviteList } from "@/components/invite/invite-list";
import { showQuery } from "@/components/invite/invite.lib";
import { TeamInviteAgain, TeamInviteForm } from "@/components/invite/team-invite-form.client";
import { Card, Note, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { requireMember } from "@/lib/auth/session.server";
import type { AddressParams } from "@/lib/list-query.lib";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("invites.send");
  return { title: (await getTranslations("team.nav"))("invites") };
}

/** An employee invites a merchant by email, and sees their own invites. */
export default async function TeamInvitesPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const member = await requireMember("invites.send");
  const query = showQuery(await searchParams);
  const [t, tInvite, invites] = await Promise.all([getTranslations("team.invites"), getTranslations("invite"), listInvites({ kind: "employee", id: member.id }, { page: query.page, state: query.show })]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body", { days: INVITE_DAYS.employee })} />
      <SectionCard icon={Mail} title={tInvite("email.send")}>
        <Note icon={LockKeyhole}>{t("private")}</Note>
        <TeamInviteForm />
      </SectionCard>
      <Card>
        <h2 className="px-(--s-pad-card) pt-(--s-pad-card) pb-3 text-(length:--s-fs-head) font-bold text-(--s-ink) max-[600px]:px-3 max-[600px]:pt-3">{tInvite("list.title")}</h2>
        <InviteList
          invites={invites}
          query={query}
          path="/team/invites"
          forTeam
          actions={{ cancel: (props) => <CancelTeamInvite {...props} />, again: (props) => <TeamInviteAgain {...props} /> }}
        />
      </Card>
    </PageContainer>
  );
}
