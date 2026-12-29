import { getTranslations } from "next-intl/server";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import { Logo } from "@/components/shell/logo";
import { BottomNav, SidebarNav, SideSwitch, TopLinks } from "@/components/shell/nav.client";
import { PausedBanner } from "@/components/shell/paused-banner";
import { SignOutButton } from "@/components/shell/sign-out.client";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Avatar } from "@/components/ui/avatar";
import { requireMember } from "@/lib/auth/session.server";
import { UnreadWatcher } from "@/lib/unread.client";

/** Waits for the session, so nobody who is neither a freelancer nor a client sees the menu, and the redirect is a real one. */
export const instant = false;

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { freelancer, client, side } = await requireMember();
  const shown = { sides: { work: freelancer !== null, hire: client !== null }, side };
  const person = side === "hire" && client ? { name: client.displayName, photo: null, note: null } : { name: freelancer?.displayName ?? "", photo: freelancerImageUrl(freelancer?.photoPath ?? null), note: freelancer?.jobTitle };
  const t = await getTranslations("common");
  return (
    <div data-compact className="flex min-h-dvh">
      <aside data-dark-frame className="fixed inset-y-0 start-0 z-40 flex w-(--s-w-sidebar) flex-col bg-(--s-frame) max-[1020px]:hidden">
        <div className="flex h-[60px] shrink-0 items-center px-[18px]">
          <Logo alt={t("brand")} onDark />
        </div>
        <SidebarNav {...shown} />
        <div className="flex shrink-0 flex-col gap-2 border-t border-(--s-line-soft) p-3">
          <SideSwitch {...shown} />
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <Avatar name={person.name} src={person.photo} size={34} />
            <div className="min-w-0 leading-tight">
              <b className="block truncate text-[12.5px] font-bold text-(--s-ink)">{person.name}</b>
              {person.note && <span className="block truncate text-[11px] text-(--s-subtle)">{person.note}</span>}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <LanguageSwitch className="h-9" />
            <ThemeSwitch className="h-9" />
          </div>
          <SignOutButton className="min-h-9 rounded-[11px] px-2.5 text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink)" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col min-[1021px]:ms-(--s-w-sidebar)">
        <header className="flex h-[60px] shrink-0 items-center justify-between gap-2 border-b border-(--s-line) bg-(--s-surface) px-3 min-[1021px]:hidden">
          <Logo alt={t("brand")} />
          <div className="flex items-center">
            <TopLinks />
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col [background:var(--s-wash),var(--background)] min-[1021px]:my-1 min-[1021px]:me-1">
          {shown.sides.work && shown.sides.hire && (
            <div className="flex justify-center border-b border-(--s-line) bg-(--s-surface) px-3 py-2 min-[1021px]:hidden">
              <SideSwitch {...shown} />
            </div>
          )}
          {freelancer && <PausedBanner freelancer={freelancer} />}
          <main className="min-w-0 flex-1 max-[1020px]:pb-[calc(72px+env(safe-area-inset-bottom))]">{children}</main>
        </div>
      </div>
      {/* The rounded edge of the page on desktop. Its wide shadow paints the frame, so the corners stay round while the page scrolls. */}
      <div
        aria-hidden
        data-dark-frame
        className="pointer-events-none fixed inset-y-1 start-(--s-w-sidebar) end-1 z-[35] rounded-3xl border border-(--s-line) shadow-[0_0_0_100vmax_var(--s-frame)] max-[1020px]:hidden"
      />
      <BottomNav {...shown} />
      <UnreadWatcher />
    </div>
  );
}
