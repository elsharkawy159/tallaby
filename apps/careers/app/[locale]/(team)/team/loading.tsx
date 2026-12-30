import { getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer } from "@/components/ui";

export default async function Loading() {
  const t = await getTranslations("team");
  return (
    <PageContainer>
      <LoadingCards label={t("loading")} />
    </PageContainer>
  );
}
