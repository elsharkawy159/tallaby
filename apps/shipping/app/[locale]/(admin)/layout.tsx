import { Suspense } from "react";

import { Skeleton } from "@workspace/ui/components/skeleton";

import { AdminSession } from "./_components/layout/admin-session.data";
import { DispatchRealtime } from "./_components/dispatch-realtime";
import { Header } from "./_components/layout/header";
import { MobileNav } from "./_components/layout/mobile-nav";
import { Sidebar } from "./_components/layout/sidebar";

/**
 * The admin frame. It awaits nothing, so the frame (sidebar, header, nav) is
 * part of every page's prerendered static shell and holds no data. The
 * signed-in admin streams into the header behind <Suspense>: `AdminSession`
 * runs the same role check this layout used to run and redirects anyone who
 * isn't a verified admin. `proxy.ts` sends them away first, and every data
 * loader re-checks with `requireShippingAdmin()`.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      {/* One dispatch subscription for the whole admin session. It reads the
          URL (request data), so it mounts behind its own Suspense. */}
      <Suspense fallback={null}>
        <DispatchRealtime />
      </Suspense>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          userMenu={
            <Suspense fallback={<UserMenuSkeleton />}>
              <AdminSession />
            </Suspense>
          }
        />
        <main className="flex-1 bg-gray-50 p-4 pb-20 md:p-6 md:pb-6 dark:bg-gray-900">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

/** Same size as `UserMenu`: name and email (sm and up) and the sign-out button. */
function UserMenuSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden space-y-1 sm:block">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
      <Skeleton className="h-8 w-9 rounded-md sm:w-24" />
    </div>
  );
}
