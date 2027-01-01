import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requireTeamReader } from "@/lib/auth/session.server";
import { peopleQuery, type AddressParams } from "@/lib/list-query.lib";
import { PeopleData } from "./people.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireTeamReader("team.performance");
  return { title: (await getTranslations("team.people"))("title") };
}

/** A manager's team in one month: counts against targets, and who needs help. Never anybody's money. */
export default async function PeoplePage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamReader("team.performance");
  const [t, params] = await Promise.all([getTranslations("team.people"), searchParams]);
  return (
    <PageContainer data-print="">
      <PageHeader title={t("title")} description={`${t("body")} ${t("noMoney")}`} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={2} />}>
        <PeopleData member={member} userId={userId} query={peopleQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
