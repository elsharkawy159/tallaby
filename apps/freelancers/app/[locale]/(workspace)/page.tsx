import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";

export default async function OverviewPage() {
  const t = await getTranslations("nav");
  return (
    <PageContainer>
      <PageHeader title={t("overview")} />
    </PageContainer>
  );
}
