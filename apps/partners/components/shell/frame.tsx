import { getTranslations } from "next-intl/server";
import type { SalesRole } from "@workspace/lib/sales";
import { Logo } from "./logo";
import { BottomNav, SidebarNav } from "./nav.client";

/** The frame around every signed-in page: the menu, the header, then the page. `role` is an employee's; without one it is a partner's. */
export async function Frame({ role, header, banner, children }: { role?: SalesRole; header: React.ReactNode; banner?: React.ReactNode; children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <div data-compact className="group/frame flex min-h-dvh">
      <aside data-dark-frame className="fixed inset-y-0 start-0 z-40 flex w-(--s-w-sidebar) flex-col bg-(--s-frame) max-[1020px]:hidden group-has-data-print/frame:print:hidden">
        <div className="flex h-[60px] shrink-0 items-center px-[18px]">
          <Logo alt={t("brand")} onDark />
        </div>
        <SidebarNav role={role} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col min-[1021px]:ms-(--s-w-sidebar) group-has-data-print/frame:print:ms-0!">
        <div className="flex min-w-0 flex-1 flex-col [background:var(--s-wash),var(--background)] min-[1021px]:my-1 min-[1021px]:me-1 group-has-data-print/frame:print:m-0! group-has-data-print/frame:print:[background:none]">
          <header className="flex h-[60px] shrink-0 items-center gap-1 border-b border-(--s-line) px-(--s-pad-page) max-[1020px]:bg-(--s-surface) max-[1020px]:px-3 group-has-data-print/frame:print:hidden">
            <Logo alt={t("brand")} className="min-[1021px]:hidden" />
            <div className="ms-auto flex min-w-0 items-center gap-1">{header}</div>
          </header>
          {banner}
          <main className="min-w-0 flex-1 max-[1020px]:pb-[calc(72px+env(safe-area-inset-bottom))]">{children}</main>
        </div>
      </div>
      {/* The rounded edge of the page on desktop. Its wide shadow paints the frame, so the corners stay round while the page scrolls. */}
      <div
        aria-hidden
        data-dark-frame
        className="pointer-events-none fixed inset-y-1 start-(--s-w-sidebar) end-1 z-[35] rounded-3xl border border-(--s-line) shadow-[0_0_0_100vmax_var(--s-frame)] max-[1020px]:hidden group-has-data-print/frame:print:hidden"
      />
      <BottomNav role={role} />
    </div>
  );
}
