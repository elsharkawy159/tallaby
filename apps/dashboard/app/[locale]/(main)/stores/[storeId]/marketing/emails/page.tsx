import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { EmailCampaignsData } from "@/app/[locale]/(main)/marketing/emails/email-campaigns.data";

export const instant = true;

// "Send now" keeps sending in after() for up to 4 minutes.
export const maxDuration = 300;

type Props = { params: Promise<{ storeId: string }> };

/**
 * Marketing › Email campaigns: store emails to customers and subscribers, plus win-back
 * (ROADMAP.md F-16a, F-16e, F-145d; `/marketing/emails` redirects here).
 */
export default function StoreEmailCampaignsPage({ params }: Props) {
  const t = useTranslations("emailCampaigns");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-(--s-r-card)" />}>
        <EmailCampaignsContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function EmailCampaignsContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any campaign is read.
  const { actor, store } = await loadStorePageAccessFor((await params).storeId, "marketing.view");
  return (
    <AccessProvider permissions={actor.permissions}>
      <EmailCampaignsData storeId={store.id} />
    </AccessProvider>
  );
}
