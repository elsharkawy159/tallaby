import { ReactNode, Suspense } from "react";
import SidebarData from "./_components/layout/sidebar.data";
import HeaderData from "./_components/layout/header.data";
import { HeaderSkeleton } from "./_components/layout/header-skeleton";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { MobileNavProvider } from "./_components/layout/mobile-nav";
import { NotificationsLiveProvider } from "./_components/layout/notifications-live.client";
import { SectionTabsBar } from "./_components/section-tabs";

interface DashboardShellProps {
  children: ReactNode;
}

function SidebarFallback() {
  return (
    <aside className="hidden lg:flex h-full w-64 shrink-0 flex-col gap-3 border-r bg-background p-4">
      <Skeleton className="h-8 w-32" />
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </aside>
  );
}

/**
 * The admin frame. It awaits nothing, so the frame (sidebar and header
 * skeletons) is a prerendered static shell with no admin data; the sidebar and
 * the header (signed-in admin) stream into their own <Suspense> holes. Access
 * stays enforced: `proxy.ts` sends anyone who isn't a verified admin to
 * /login, and every page's data loader re-checks with `getCurrentAdminUser`
 * (React.cache-wrapped, one auth round trip per request shared by the
 * header, sidebar and page).
 */
export default function DashboardLayout({ children }: DashboardShellProps) {
  return (
    <NotificationsLiveProvider>
      <MobileNavProvider>
        {/* Pinned to the viewport so the document itself can never scroll:
            the sidebar and header stay put and the page pane below is the
            only scroll container. */}
        <div className="fixed inset-0 flex overflow-hidden">
          <Suspense fallback={<SidebarFallback />}>
            <SidebarData />
          </Suspense>
          {/* min-w-0 lets wide content (tables) scroll inside the page instead
              of stretching it past the viewport. */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Suspense fallback={<HeaderSkeleton />}>
              <HeaderData />
            </Suspense>
            <SectionTabsBar />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <main className="bg-muted/40 min-h-full min-w-0 p-3 sm:p-4 md:p-6">
                {children}
              </main>
            </div>
          </div>
        </div>
      </MobileNavProvider>
    </NotificationsLiveProvider>
  );
}
