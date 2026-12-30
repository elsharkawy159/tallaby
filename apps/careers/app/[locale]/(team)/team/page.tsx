import type { Metadata } from "next";
import { ArrowLeft, CalendarDays, ClipboardCheck, ClipboardList, Inbox, Star, UsersRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { mayCreateJobs, mayHire, mayManageTeam, mayOpenJobs } from "@workspace/lib/careers";
import { getOverview } from "@workspace/lib/careers/server";
import { Button, Card, IconTile, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.overview") };
}

export default async function OverviewPage() {
  const access = await requireAccess();
  const [t, counts] = await Promise.all([getTranslations("team.overview"), getOverview(access)]);
  const jobs = mayOpenJobs(access);
  const cards = [
    { key: "waiting", icon: Inbox, href: "/team/applications", shown: jobs },
    { key: "week", icon: UsersRound, href: "/team/applications", shown: jobs },
    { key: "openJobs", icon: ClipboardList, href: "/team/jobs?status=published", shown: jobs },
    { key: "toReview", icon: Star, href: "/team/applications", shown: mayHire(access) },
    { key: "interviews", icon: CalendarDays, href: "/team/interviews", shown: mayHire(access) },
    { key: "toApprove", icon: ClipboardCheck, href: "/team/jobs?status=pending_approval", shown: counts.toApprove > 0 },
  ] as const;
  return (
    <PageContainer>
      <PageHeader
        title={t("hello", { name: access.name })}
        actions={
          mayCreateJobs(access) && (
            <Button asChild>
              <Link href="/team/jobs?new=1">{t("newJob")}</Link>
            </Button>
          )
        }
      />
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 max-[600px]:grid-cols-2">
        {cards
          .filter(({ shown }) => shown)
          .map(({ key, icon, href }) => (
            <li key={key}>
              <Card className="relative flex h-full flex-col gap-2 p-4 hover:border-(--s-outline-hover)">
                <IconTile icon={icon} />
                <b className="text-[26px] leading-tight font-bold text-(--s-ink)">{counts[key]}</b>
                <Link href={href} className="text-[13px] text-(--s-muted) after:absolute after:inset-0">
                  {t(key)}
                </Link>
              </Card>
            </li>
          ))}
      </ul>
      {mayManageTeam(access) && (
        <SectionCard
          icon={UsersRound}
          title={t("teamTitle")}
          description={t("teamBody")}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/team/settings">
                {t("teamAction")}
                <ArrowLeft aria-hidden className="ltr:rotate-180" />
              </Link>
            </Button>
          }
        />
      )}
    </PageContainer>
  );
}
