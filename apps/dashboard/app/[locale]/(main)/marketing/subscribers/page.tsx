import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { SubscribersData } from "./subscribers.data";

export const instant = true;

type SearchParams = { q?: string; status?: string; page?: string };

/** Marketing › Subscribers: newsletter sign-ups from the store's forms (ROADMAP.md F-16d). */
export default function SubscribersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const t = useTranslations("subscribers");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-[24px]" />}>
        <SubscribersContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function SubscribersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const one = (value: unknown) => (typeof value === "string" ? value : null);
  return <SubscribersData query={one(params.q)} status={one(params.status)} page={one(params.page)} />;
}
