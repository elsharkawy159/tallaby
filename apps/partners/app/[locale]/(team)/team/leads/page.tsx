import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import { can } from "@workspace/lib/sales";
import { AddLead } from "@/components/leads/add-lead.client";
import { Button, LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember, requireTeamLogin } from "@/lib/auth/session.server";
import { leadsQuery, type AddressParams } from "@/lib/list-query.lib";
import { LeadsData } from "./leads.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  // Asked first, so the title doesn't name a page that isn't there for this person.
  await requireMember("leads.own");
  return { title: (await getTranslations("team.leads"))("title") };
}

/** The leads of an employee, and of a manager's team. It opens on who to follow up today. */
export default async function TeamLeadsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const { member, userId } = await requireTeamLogin("leads.own");
  const [t, params] = await Promise.all([getTranslations("team.leads"), searchParams]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body")} actions={
          member.employed && (
            <>
              {can(member.role, "leads.assign") && (
                <Button asChild variant="outline">
                  <Link href="/team/leads/assign">{t("assign.open")}</Link>
                </Button>
              )}
              <AddLead today={cairoToday()} />
            </>
          )
        } />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <LeadsData member={member} userId={userId} query={leadsQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
