import { Suspense } from "react";
import { SidebarSkeleton } from "@/components/dashboard/sidebar-skeleton.client";
import { HeaderSkeleton } from "@/components/layout/header-skeleton";
import { MainContentWrapper } from "@/components/layout/main-content-wrapper";
import { HeaderBoundary, OptionalPieceBoundary, SidebarBoundary } from "@/components/layout/shell-boundary.client";
import { MateData } from "@/components/mate/mate.data";
import {
  AccountMoneyShell,
  BottomNavData,
  GatedSidebar,
  HeaderData,
  RestrictedBanner,
  SellerGate,
  ShellDialogs,
  ShellProviders,
} from "@/components/layout/shell.data";

/**
 * The dashboard frame (docs/plans/dashboard-performance.md B2). It awaits
 * nothing, so the frame (sidebar and header skeletons) is a prerendered static
 * shell, the same bytes for every seller; each piece of seller data streams
 * into its own <Suspense> hole (components/layout/shell.data.tsx). The access
 * gate is one of those holes: a blocked seller gets a full-screen notice over
 * the frame, a customer account is sent to /signup, and the pages' own loaders
 * still refuse them (lib/auth/require-seller.server.ts). A piece that fails to
 * load fails alone (shell-boundary.client.tsx); the gate has no boundary, so a
 * failed access check still stops the page.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Seller profile + store link and the EGP rate for the sidebar, header and pages, as promises (never awaited here).
    <ShellProviders>
      {/* .seller-shell switches on the design system and data-compact its desktop density (app/globals.css). Only this layout has data-compact, so (builder) and /login keep the roomy sizes. */}
      <div data-compact className="seller-shell flex min-h-screen w-full overflow-x-clip bg-background">
        <SidebarBoundary>
          <Suspense fallback={<SidebarSkeleton />}>
            <GatedSidebar />
          </Suspense>
        </SidebarBoundary>

        {/* Main Content Area */}
        <MainContentWrapper>
          {/* Desktop: the header and the page are one rounded panel on the frame colour the sidebar shares (owner, 2026-11-27; .seller-panel in app/globals.css).
              Its rounded border is drawn by the fixed viewport frame in MainContentWrapper, so it stays on screen while the window scrolls. */}
          <div className="seller-panel flex min-w-0 flex-1 flex-col min-[1021px]:my-1 min-[1021px]:me-1">
            <HeaderBoundary>
              <Suspense fallback={<HeaderSkeleton />}>
                <HeaderData />
              </Suspense>
            </HeaderBoundary>
            <Suspense fallback={null}>
              <RestrictedBanner />
            </Suspense>
            <AccountMoneyShell>
              <main className="min-w-0 flex-1">{children}</main>
            </AccountMoneyShell>
          </div>
        </MainContentWrapper>
        {/* Phones and tablets: Home, Products, Orders, Search (owner, 2026-11-18). Fixed, so no fallback is needed for layout. */}
        <OptionalPieceBoundary>
          <Suspense fallback={null}>
            <BottomNavData />
          </Suspense>
        </OptionalPieceBoundary>
        {/* Tallaby Mate, the help chat (F-135d): renders nothing while its switch is off. */}
        <OptionalPieceBoundary>
          <Suspense fallback={null}>
            <MateData />
          </Suspense>
        </OptionalPieceBoundary>
        <OptionalPieceBoundary>
          <Suspense fallback={null}>
            <ShellDialogs />
          </Suspense>
        </OptionalPieceBoundary>
        <Suspense fallback={null}>
          <SellerGate />
        </Suspense>
      </div>
    </ShellProviders>
  );
}
