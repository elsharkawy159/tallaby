import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { SubscribersData } from "@/app/[locale]/(main)/marketing/subscribers/subscribers.data";

export const instant = true;

type SearchParams = { q?: string; status?: string; page?: string };
type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<SearchParams> };

/** Subscribers: newsletter sign-ups from this store's forms (ROADMAP.md F-16d, F-145d; `/marketing/subscribers` redirects here). */
export default function StoreSubscribersPage({ params, searchParams }: Props) {
  const t = useTranslations("subscribers");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-(--s-r-card)" />}>
        <SubscribersContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function SubscribersContent({ params, searchParams }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any sign-up is read. Staff (F-09d):
  // marketing.view, and customers.view since sign-ups are personal data (T9).
  const { actor, store } = await loadStorePageAccessFor((await params).storeId, "marketing.view");
  if (!actor.permissions.includes("customers.view")) notFound();
  const query = await searchParams;
  const one = (value: unknown) => (typeof value === "string" ? value : null);
  return (
    <AccessProvider permissions={actor.permissions}>
      <SubscribersData storeId={store.id} query={one(query.q)} status={one(query.status)} page={one(query.page)} />
    </AccessProvider>
  );
}
