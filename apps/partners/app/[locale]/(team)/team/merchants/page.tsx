import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@workspace/lib/sales";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { teamMerchantsQuery, type AddressParams } from "@/lib/list-query.lib";
import { personName } from "@/lib/people-view.server";
import { TeamMerchantsData } from "./merchants.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("merchants.own");
  return { title: (await getTranslations("team.merchants"))("title") };
}

/** The merchants an employee brought: where each one is, and how to reach them. For a manager also those of their team, or of one person in it. */
export default async function TeamMerchantsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamLogin("merchants.own");
  const [t, params] = await Promise.all([getTranslations("team.merchants"), searchParams]);
  const query = teamMerchantsQuery(params);
  const { whose } = query;
  // For a specialist there is no such list.
  if (whose && !can(member.role, "merchants.team")) notFound();
  const person = whose && whose !== "team" ? await personName(userId, whose) : undefined;
  if (person === null && member.employed) notFound();
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t(whose ? "bodyTeam" : "body")} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <TeamMerchantsData member={member} userId={userId} query={query} person={person ?? undefined} />
      </Suspense>
    </PageContainer>
  );
}
