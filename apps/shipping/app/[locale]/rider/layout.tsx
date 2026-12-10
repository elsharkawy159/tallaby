import { Suspense } from "react";

import { Skeleton } from "@workspace/ui/components/skeleton";

import { LanguageSwitcher } from "@/components/language-switcher";
import { RiderLogo } from "./_components/rider-logo";
import { RiderSession } from "./_components/rider-session.data";
import { RiderUserMenu } from "./_components/rider-user-menu";

/**
 * The rider frame. It awaits nothing, so the header (logo, language, menu) is
 * part of every rider page's prerendered static shell and holds no data. The
 * signed-in rider streams in behind <Suspense>: `RiderSession` runs the same
 * role check this layout used to run, then mounts the availability toggle and
 * the realtime subscription. `proxy.ts` gates navigation first, and every
 * rider loader re-checks with `requireRider()` and scopes by the session id.
 */
export default function RiderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-40 border-b border-border bg-white dark:bg-gray-950">
        <div className="relative mx-auto flex h-14 max-w-md items-center justify-between px-4">
          <RiderLogo />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <Suspense fallback={<Skeleton className="h-[42px] w-36 rounded-full" />}>
              <RiderSession />
            </Suspense>
          </div>
          <div className="flex items-center gap-1">
            <LanguageSwitcher variant="icon-popover" />
            <RiderUserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md p-4">{children}</main>
    </div>
  );
}
