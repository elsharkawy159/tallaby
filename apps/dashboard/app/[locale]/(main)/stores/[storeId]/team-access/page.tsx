import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Users } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Link } from "@/i18n/navigation";
import { customSwitches, isStaffRole } from "@workspace/lib/staff";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { PageContainer, PageHeader, Row, Rows, SectionCard } from "@/components/seller-ui";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { staffAreaLinks } from "./team-access.lib";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("teamAccess");
  return { title: t("title") };
}

/**
 * A shared store's "Your access" page (ROADMAP.md F-09c, F-09d): which store,
 * the user's role, what it covers and links to the areas the role opens (the
 * same ones as their sidebar). Staff land here only when their role opens no
 * other area first (staffLandingPath). Any active member (or the owner) may
 * open it; anyone else gets a 404.
 */
export default function TeamAccessPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-(--s-r-row)" />}>
        <TeamAccessContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function TeamAccessContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { actor, seller, store } = await loadStorePageFor((await params).storeId, "member");
  const [t, tRoles, tHints, tNav] = await Promise.all([
    getTranslations("teamAccess"),
    getTranslations("staffRoles"),
    getTranslations("staffRoleHints"),
    getTranslations("nav"),
  ]);
  const role = actor.role;
  const custom = isStaffRole(role) && customSwitches(role, actor.permissions) !== null;
  // The owner sees the page as staff do, without the links (their sidebar has everything).
  const areas = role ? staffAreaLinks(store.id, actor.permissions, storeBuilderEnabled(seller.sellerId)) : [];
  return (
    <>
      <PageHeader title={<bdi>{store.name}</bdi>} description={role ? t("sharedAs", { role: tRoles(role) }) : t("ownerView")} />
      <SectionCard icon={Users} title={t("title")} description={role ? (custom ? t("customHint") : tHints(role)) : t("ownerHint")}>
        {areas.length > 0 && (
          <Rows aria-label={t("areas")}>
            {areas.map(({ key, href, icon: Icon }) => (
              <Row
                key={key}
                start={Icon ? <Icon className="size-4 text-(--s-subtle)" aria-hidden /> : undefined}
                title={
                  <Link href={href} className="hover:underline">
                    {tNav(key)}
                  </Link>
                }
                end={<ChevronRight className="size-4 text-(--s-subtle) rtl:rotate-180" aria-hidden />}
              />
            ))}
          </Rows>
        )}
      </SectionCard>
    </>
  );
}
