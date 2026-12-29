import { Suspense } from "react";
import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryNames } from "@workspace/lib/freelancers";
import { listInvitedJobs, listOwnProposals } from "@workspace/lib/freelancers/server";
import { ProposalSummary } from "@/components/proposals/proposal-summary";
import { JobList } from "@/components/public/job-card";
import { Button, Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { Link } from "@/i18n/navigation";
import { requireFreelancer } from "@/lib/auth/session.server";
import { getCategories } from "@/lib/talent.server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("proposals");
  return { title: t("title") };
}

export default async function ProposalsPage() {
  const t = await getTranslations("proposals");
  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild>
            <Link href="/jobs">{t("browse")}</Link>
          </Button>
        }
      />
      <Suspense fallback={<CardsSkeleton />}>
        <ProposalsData />
      </Suspense>
    </PageContainer>
  );
}

async function ProposalsData() {
  const { userId } = await requireFreelancer();
  const [t, locale, proposals, invited, categories] = await Promise.all([getTranslations("proposals"), getLocale(), listOwnProposals(userId), listInvitedJobs(userId), getCategories()]);
  return (
    <>
      {invited.length > 0 && (
        <section aria-labelledby="invitations" className="flex flex-col gap-3">
          <h2 id="invitations" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("invitations")}
          </h2>
          <JobList jobs={invited} names={talentCategoryNames(categories, locale)} />
        </section>
      )}
      {proposals.length === 0 ? (
        <Card>
          <EmptyState icon={FileText} title={t("emptyTitle")} description={t("emptyBody")} />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 items-start gap-3 max-[1180px]:grid-cols-1">
          {proposals.map((proposal) => (
            <li key={proposal.id} className="min-w-0">
              <ProposalSummary proposal={proposal} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
