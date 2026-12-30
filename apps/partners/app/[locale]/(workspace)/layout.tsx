import { getLocale, getTranslations } from "next-intl/server";
import { listPartnerBells, PARTNERS_WHATSAPP_GROUP } from "@workspace/lib/partners/server";
import { Bell } from "@/components/bell/bell.client";
import { bellItems } from "@/components/bell/bell.lib";
import { AccountMenu } from "@/components/shell/account-menu.client";
import { Logo } from "@/components/shell/logo";
import { BottomNav, SidebarNav } from "@/components/shell/nav.client";
import { SuspendedBanner } from "@/components/shell/suspended-banner";
import { requirePartner } from "@/lib/auth/session.server";

/** Waits for the session, so nobody who isn't a partner is ever sent the menu or the group link. */
export const instant = false;

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const partner = await requirePartner();
  const [t, tBell, locale, bells] = await Promise.all([getTranslations("common"), getTranslations("bell"), getLocale(), listPartnerBells(partner.id)]);
  return (
    <div data-compact className="flex min-h-dvh">
      <aside data-dark-frame className="fixed inset-y-0 start-0 z-40 flex w-(--s-w-sidebar) flex-col bg-(--s-frame) max-[1020px]:hidden">
        <div className="flex h-[60px] shrink-0 items-center px-[18px]">
          <Logo alt={t("brand")} onDark />
        </div>
        <SidebarNav />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col min-[1021px]:ms-(--s-w-sidebar)">
        <div className="flex min-w-0 flex-1 flex-col [background:var(--s-wash),var(--background)] min-[1021px]:my-1 min-[1021px]:me-1">
          <header className="flex h-[60px] shrink-0 items-center gap-1 border-b border-(--s-line) px-(--s-pad-page) max-[1020px]:bg-(--s-surface) max-[1020px]:px-3">
            <Logo alt={t("brand")} className="min-[1021px]:hidden" />
            <div className="ms-auto flex min-w-0 items-center gap-1">
              <Bell initial={bellItems(bells, tBell, locale)} />
              <AccountMenu name={partner.name} groupUrl={PARTNERS_WHATSAPP_GROUP} />
            </div>
          </header>
          <SuspendedBanner partner={partner} />
          <main className="min-w-0 flex-1 max-[1020px]:pb-[calc(72px+env(safe-area-inset-bottom))]">{children}</main>
        </div>
      </div>
      {/* The rounded edge of the page on desktop. Its wide shadow paints the frame, so the corners stay round while the page scrolls. */}
      <div
        aria-hidden
        data-dark-frame
        className="pointer-events-none fixed inset-y-1 start-(--s-w-sidebar) end-1 z-[35] rounded-3xl border border-(--s-line) shadow-[0_0_0_100vmax_var(--s-frame)] max-[1020px]:hidden"
      />
      <BottomNav />
    </div>
  );
}
