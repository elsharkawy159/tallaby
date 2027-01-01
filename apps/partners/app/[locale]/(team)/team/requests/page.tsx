import type { Metadata } from "next";
import { CalendarClock, HandHelping } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { REQUEST_DETAILS_DAYS, REQUEST_OPEN_DAYS } from "@workspace/lib/sales";
import { listMyRequests } from "@workspace/lib/sales/server";
import { RequestForm } from "@/components/requests/request-form.client";
import { RequestList } from "@/components/requests/request-list";
import { Card, EmptyState, PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { requireTeamLogin } from "@/lib/auth/session.server";
import { pageNumber, type AddressParams } from "@/lib/list-query.lib";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireTeamLogin("merchants.own");
  return { title: (await getTranslations("team.nav"))("requests") };
}

/** An employee asks for a merchant who doesn't count for them, and sees their own requests. */
export default async function TeamRequestsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { userId } = await requireTeamLogin("merchants.own");
  const [t, mine] = await Promise.all([getTranslations("team.requests"), searchParams.then(({ page }) => listMyRequests(userId, { page: pageNumber(page) }))]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body")} />
      {mine === null ? (
        <Card>
          <EmptyState icon={CalendarClock} title={t("notYet.title")} description={t("notYet.body")} />
        </Card>
      ) : (
        <>
          <SectionCard icon={HandHelping} title={t("form")}>
            <RequestForm />
          </SectionCard>
          <Card>
            <h2 className="px-(--s-pad-card) pt-(--s-pad-card) text-(length:--s-fs-head) font-bold text-(--s-ink) max-[600px]:px-3 max-[600px]:pt-3">{t("list")}</h2>
            <p className="px-(--s-pad-card) pt-1 pb-3 text-xs text-(--s-subtle) max-[600px]:px-3">{t("kept", { days: REQUEST_DETAILS_DAYS, open: REQUEST_OPEN_DAYS })}</p>
            <RequestList {...mine} />
          </Card>
        </>
      )}
    </PageContainer>
  );
}
