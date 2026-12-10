import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { DiscountRulesData } from "./discount-rules.data";

export const instant = true;

/** Marketing › Automatic discounts: store-wide rules with no code (ROADMAP.md F-13a). */
export default function DiscountRulesPage() {
  const t = useTranslations("discountRules");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-[24px]" />}>
        <DiscountRulesData />
      </Suspense>
    </PageContainer>
  );
}
