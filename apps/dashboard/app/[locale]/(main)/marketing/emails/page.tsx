import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { EmailCampaignsData } from "./email-campaigns.data";

export const instant = true;

// "Send now" keeps sending in after() for up to 4 minutes.
export const maxDuration = 300;

/** Marketing › Email campaigns: store emails to customers and subscribers, plus win-back (ROADMAP.md F-16a, F-16e). */
export default function EmailCampaignsPage() {
  const t = useTranslations("emailCampaigns");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-[24px]" />}>
        <EmailCampaignsData />
      </Suspense>
    </PageContainer>
  );
}
