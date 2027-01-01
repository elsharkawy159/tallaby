import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { teamMerchantsQuery, type AddressParams } from "@/lib/list-query.lib";
import { TeamMerchantsData } from "./merchants.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("merchants.own");
  return { title: (await getTranslations("team.merchants"))("title") };
}

/** The merchants an employee brought: where each one is, and how to reach them. */
export default async function TeamMerchantsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamLogin("merchants.own");
  const [t, params] = await Promise.all([getTranslations("team.merchants"), searchParams]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body")} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <TeamMerchantsData member={member} userId={userId} query={teamMerchantsQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
