import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button, LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { leadsQuery, type AddressParams } from "@/lib/list-query.lib";
import { AssignData } from "./assign.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("leads.assign");
  return { title: (await getTranslations("team.leads.assign"))("title") };
}

/** Where a manager gives out the leads of their team that nobody has yet. */
export default async function AssignLeadsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamLogin("leads.assign");
  const [t, params] = await Promise.all([getTranslations("team.leads.assign"), searchParams]);
  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("body")}
        actions={
          <Button asChild variant="outline">
            <Link href="/team/leads">
              <ArrowLeft aria-hidden className="rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={2} />}>
        <AssignData member={member} userId={userId} query={leadsQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
