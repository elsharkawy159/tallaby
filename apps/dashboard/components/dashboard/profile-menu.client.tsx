"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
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

/** A menu row, the same size as the language, theme and install rows. */
const ROW =
  "flex min-h-(--s-h-md) w-full cursor-pointer items-center gap-[11px] rounded-xl px-3 text-start text-[13px] font-medium text-(--s-muted) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:cursor-wait disabled:opacity-60 [&_svg]:size-[18px] [&_svg]:shrink-0";

/**
 * Language, dark mode, install app and Log out (owner, 2026-12-13, F-145). They
 * live in the store menu at the top of the sidebar (owner, 2026-12-14), or in
 * the account menu there for a seller with no store yet, so each one is in one
 * place. Delete account sits with Log out (owner, 2026-12-29); Google Play needs it
 * reachable in the app (F-140).
 */
export function AccountMenuItems({ canDeleteAccount }: { /** Sellers only: a person who just helps in a shared store has no seller account. */ canDeleteAccount: boolean }) {
  const t = useTranslations("nav");
  const [isLoggingOut, startLogout] = useTransition();
  return (
    <>
      <div className="flex flex-col p-2">
        <LanguageToggle row />
        <ThemeToggle row />
        <InstallAppButton row />
      </div>
      <hr className="mx-3 border-(--s-line-soft)" />
      <div className="flex flex-col p-2">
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
          className={cn(ROW, "hover:bg-[#dc2626]/10 hover:text-[#dc2626]")}
        >
          <LogOut aria-hidden className="rtl:-scale-x-100" />
          {t("logout")}
        </button>
        {canDeleteAccount && (
          <Link href="/settings/account/delete" className={cn(ROW, "hover:bg-[#dc2626]/10 hover:text-[#dc2626]")}>
            <UserX aria-hidden />
            {t("deleteAccount")}
          </Link>
        )}
      </div>
    </>
  );
}

/**
 * The account menu at the top of the sidebar for a seller with no store yet,
 * where the store menu would be: the seller's name and logo, then the account
 * items.
 */
export function ProfileMenu({ isCollapsed }: { isCollapsed: boolean }) {
  const t = useTranslations("nav");
  const rtl = useLocale().startsWith("ar");
  const seller = useSiteData().seller.data ?? null;
  const [open, setOpen] = useState(false);
  const name = seller?.businessName ?? t("vendor");
  const logo = seller?.logoUrl ? getPublicUrl(seller.logoUrl, "sellers") : undefined;

  return (
    <AnchoredSheet
      open={open}
      onOpenChange={setOpen}
      label={t("accountMenu")}
      side={isCollapsed ? (rtl ? "left" : "right") : "bottom"}
      align="start"
      className="w-[300px] gap-0"
      trigger={
        <button
          type="button"
          aria-label={`${t("accountMenu")}: ${name}`}
          title={isCollapsed ? name : undefined}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-(--s-field) bg-(--s-surface) p-2.5 text-start transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) aria-expanded:border-(--s-primary) aria-expanded:shadow-[0_0_0_3px_var(--s-focus-soft)]",
            isCollapsed && "justify-center p-1.5",
          )}
        >
          <Avatar className="size-9 shrink-0 rounded-[11px]">
            <AvatarImage src={logo} alt={t("logoAlt", { name })} />
            <AvatarFallback className="rounded-[11px] bg-primary-soft text-sm font-semibold text-primary-ink">
              {seller?.businessName?.[0] ?? <UserIcon className="size-4" />}
            </AvatarFallback>
          </Avatar>
          {!isCollapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-(length:--s-fs-md) font-bold text-(--s-ink)">{name}</span>
              <ChevronsUpDown aria-hidden className="size-[15px] shrink-0 text-(--s-faint)" />
            </>
          )}
        </button>
      }
    >
      <p className="truncate px-5 pb-0 pt-3.5 text-(length:--s-fs-md) font-bold text-(--s-ink)">{name}</p>
      <AccountMenuItems canDeleteAccount />
    </AnchoredSheet>
  );
}
