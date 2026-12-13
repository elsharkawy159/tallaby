"use client";

import { useState, useTransition } from "react";
import { ChevronsUpDown, LogOut, UserIcon, UserX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar";
import { AnchoredSheet } from "@/components/seller-ui";
import { InstallAppButton } from "@/components/layout/install-app-button.client";
import { LanguageToggle } from "@/components/layout/language-toggle.client";
import { ThemeToggle } from "@/components/layout/theme-toggle.client";
import { Link } from "@/i18n/navigation";
import { logoutWithDevice } from "@/lib/auth/logout-with-device.client";
import { cn, getPublicUrl } from "@/lib/utils";
import { useSiteData } from "@/providers/site-data";
import { useSidebarStore } from "@/stores/sidebar.store";

/** A menu row, the same size as the language, theme and install rows. */
const ROW =
  "flex min-h-10 w-full cursor-pointer items-center gap-[11px] rounded-xl px-3 text-start text-[13px] font-medium text-(--s-muted) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:cursor-wait disabled:opacity-60 [&_svg]:size-[18px] [&_svg]:shrink-0";

/**
 * The profile menu at the very bottom of the sidebar and the phone drawer
 * (owner, 2026-12-13, F-145): the seller's name and logo, then language,
 * dark mode, install app, Account › Delete account and Log out. These left
 * the top bar and the store switcher, so each one lives in one place.
 */
export function ProfileMenu({ isCollapsed }: { isCollapsed: boolean }) {
  const t = useTranslations("nav");
  const rtl = useLocale().startsWith("ar");
  const seller = useSiteData().seller.data ?? null;
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [open, setOpen] = useState(false);
  const [isLoggingOut, startLogout] = useTransition();
  const name = seller?.businessName ?? t("vendor");
  const logo = seller?.logoUrl ? getPublicUrl(seller.logoUrl, "sellers") : undefined;

  const close = () => {
    setOpen(false);
    setMobileOpen(false);
  };

  return (
    <AnchoredSheet
      open={open}
      onOpenChange={setOpen}
      label={t("accountMenu")}
      side={isCollapsed ? (rtl ? "left" : "right") : "top"}
      align={isCollapsed ? "end" : "start"}
      className="w-[280px] gap-0"
      trigger={
        <button
          type="button"
          aria-label={`${t("accountMenu")}: ${name}`}
          title={isCollapsed ? name : undefined}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-1.5 text-start transition-colors duration-150 hover:bg-(--s-hover) aria-expanded:bg-(--s-hover)",
            isCollapsed && "justify-center",
          )}
        >
          <Avatar className="size-8 shrink-0 rounded-[10px]">
            <AvatarImage src={logo} alt={t("logoAlt", { name })} />
            <AvatarFallback className="rounded-[10px] bg-primary-soft text-[13px] font-semibold text-primary-ink">
              {seller?.businessName?.[0] ?? <UserIcon className="size-4" />}
            </AvatarFallback>
          </Avatar>
          {!isCollapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-(--s-ink)">{name}</span>
              <ChevronsUpDown aria-hidden className="size-[15px] shrink-0 text-(--s-faint)" />
            </>
          )}
        </button>
      }
    >
      <p className="truncate px-5 pb-1 pt-3.5 text-[13.5px] font-bold text-(--s-ink)">{name}</p>
      <div className="flex flex-col p-2 pt-1">
        <LanguageToggle row />
        <ThemeToggle row />
        <InstallAppButton row />
      </div>
      <hr className="mx-3 border-(--s-line-soft)" />
      <div className="flex flex-col p-2 pt-1">
        <p className="px-3 pb-1 pt-1.5 text-[11.5px] font-bold text-(--s-faint)">{t("sectionAccount")}</p>
        <Link href="/settings/account/delete" className={ROW} onClick={close}>
          <UserX aria-hidden />
          {t("deleteAccount")}
        </Link>
        {/* Stays open while signing out, so the disabled row shows it's working; the redirect then leaves the page. */}
        <button
          type="button"
          disabled={isLoggingOut}
          aria-busy={isLoggingOut || undefined}
          onClick={() => {
            if (isLoggingOut) return;
            startLogout(async () => {
              await logoutWithDevice();
            });
          }}
          className={ROW}
        >
          <LogOut aria-hidden className="rtl:-scale-x-100" />
          {t("logout")}
        </button>
      </div>
    </AnchoredSheet>
  );
}
