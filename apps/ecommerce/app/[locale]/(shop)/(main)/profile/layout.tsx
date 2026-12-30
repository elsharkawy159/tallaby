import { Suspense } from "react";
import { ProfileSidebar } from "./_components/profile.chunks";
import { DynamicBreadcrumb } from "@/components/layout/dynamic-breadcrumb";
import { generateNoIndexMetadata } from "@/lib/metadata";
import type { Metadata } from "next";
import { StoreAccountPage } from "@/components/storefront/store-account-page";
import { getAddresses } from "@/actions/customer";
import { getTranslations } from "next-intl/server";
import { getProfileContext } from "./_components/profile.server";
export const metadata: Metadata = generateNoIndexMetadata();

// Profile Layout Data Component (Server Component)
async function ProfileLayoutData({ children }: { children: React.ReactNode }) {
  const profileContext = await getProfileContext();
  const { user, isGuest } = profileContext;

  // Fetch addresses server-side
  const addressesResult = await getAddresses();
  const addresses = addressesResult.success ? (addressesResult.data ?? []) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
      <div className="lg:col-span-1">
        <div className="sticky top-4">
          <ProfileSidebar
            user={user}
            addresses={addresses}
            isGuest={isGuest}
          />
        </div>
      </div>

      <div className="lg:col-span-3">{children}</div>
    </div>
  );
}

// The static shell's stand-in for the sidebar and the page (the viewer's own data streams in).
function ProfileLayoutSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
      {/* Sidebar Skeleton */}
      <div className="lg:col-span-1">
        <div className="space-y-6">
          {/* Profile Card Skeleton */}
          <div className="rounded-lg border bg-card p-6 animate-pulse">
            <div className="flex items-center space-x-4 mb-4">
              <div className="h-16 w-16 rounded-full bg-foreground/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-foreground/10 rounded w-32" />
                <div className="h-3 bg-foreground/10 rounded w-48" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-3 bg-foreground/10 rounded" />
              <div className="h-2 bg-foreground/10 rounded w-full" />
            </div>
          </div>

          {/* Navigation Skeleton */}
          <div className="rounded-lg border bg-card">
            <div className="p-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-3 px-4 py-3">
                  <div className="h-4 w-4 bg-foreground/10 rounded animate-pulse" />
                  <div className="h-4 bg-foreground/10 rounded w-20 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:col-span-3">
        <div className="rounded-lg bg-background p-6">
          <div className="animate-pulse space-y-2">
            <div className="h-4 w-32 rounded bg-foreground/10" />
            <div className="h-3 w-48 rounded bg-foreground/10" />
            <div className="h-2 w-full rounded bg-foreground/10" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Main Profile Layout Component
export default async function ProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("profile");
  const tWallet = await getTranslations("wallet");
  const tAffiliate = await getTranslations("affiliate");
  return (
    <StoreAccountPage kind="account" path="/profile" title={t("myProfile")} locale={locale}>
    <div className="min-h-screen">
      {/* Breadcrumbs */}
      <DynamicBreadcrumb
        customLabels={{
          orders: t("myOrders"),
          wallet: tWallet("myWallet"),
          affiliate: tAffiliate("navLabel"),
          addresses: t("myAddresses"),
          wishlist: t("myWishlist"),
          security: t("securitySettings"),
        }}
      />

      {/* Main Content */}
      <main className="container pb-8">
        <Suspense fallback={<ProfileLayoutSkeleton />}>
          <ProfileLayoutData>{children}</ProfileLayoutData>
        </Suspense>
      </main>
    </div>
    </StoreAccountPage>
  );
}
