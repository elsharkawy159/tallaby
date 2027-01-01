import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { performanceYear, type AddressParams } from "@/lib/list-query.lib";
import { PerformanceData } from "./performance.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("targets.own");
  return { title: (await getTranslations("team.performance"))("title") };
}

/** An employee's months: counts against targets, and each month's bonus. It comes as a whole, so nothing moves while it loads. */
export default async function PerformancePage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamLogin("targets.own");
  const [t, params] = await Promise.all([getTranslations("team.performance"), searchParams]);
  return (
    <PageContainer data-print="wide">
      <PageHeader title={t("title")} description={t("body")} />
      {/* On paper nothing else says whose months these are. */}
      <p className="hidden font-semibold text-(--s-ink) print:block">
        <bdi>{member.name}</bdi>
      </p>
      <PerformanceData member={member} userId={userId} asked={performanceYear(params)} />
    </PageContainer>
  );
}
