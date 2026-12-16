import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Note, PageContainer, PageHeader, SectionCard } from "@/components/seller-ui";
import { loadStorePageFor } from "@/lib/stores/store-page.server";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("teamAccess");
  return { title: t("title") };
}

/**
 * The page a store shared with the user opens on (ROADMAP.md F-09c): which
 * store, the user's role and what it covers. Nothing else of the store is
 * open to staff until F-09d opens its areas one at a time. Any active member
 * (or the owner) may open it; anyone else gets a 404.
 */
export default function TeamAccessPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-[20px]" />}>
        <TeamAccessContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function TeamAccessContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { actor, store } = await loadStorePageFor((await params).storeId, "member");
  const [t, tRoles, tHints] = await Promise.all([
    getTranslations("teamAccess"),
    getTranslations("staffRoles"),
    getTranslations("staffRoleHints"),
  ]);
  const role = actor.role;
  return (
    <>
      <PageHeader title={<bdi>{store.name}</bdi>} description={role ? t("sharedAs", { role: tRoles(role) }) : t("ownerView")} />
      <SectionCard icon={Users} title={t("title")} description={role ? tHints(role) : t("ownerHint")}>
        <Note tone="info">{t("soon")}</Note>
      </SectionCard>
    </>
  );
}
