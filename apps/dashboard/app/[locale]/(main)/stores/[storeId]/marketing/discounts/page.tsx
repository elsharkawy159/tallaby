import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { DiscountRulesData } from "@/app/[locale]/(main)/marketing/discounts/discount-rules.data";
import { BackToList } from "../back-link";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/** Marketing › Automatic discounts: store-wide rules with no code (ROADMAP.md F-13a, F-145d; `/marketing/discounts` redirects here). */
export default function StoreDiscountRulesPage({ params }: Props) {
  const t = useTranslations("discountRules");
  return (
    <PageContainer narrow>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Suspense>
            <BackToTools params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-48 rounded-(--s-r-card)" />}>
        <DiscountRulesContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function BackToTools({ params }: Props) {
  return <BackToList storeId={(await params).storeId} list="tools" />;
}

async function DiscountRulesContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any rule is read.
  const { actor, store } = await loadStorePageAccessFor((await params).storeId, "marketing.view");
  return (
    <AccessProvider permissions={actor.permissions}>
      <DiscountRulesData storeId={store.id} />
    </AccessProvider>
  );
}
