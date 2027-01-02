"use client";

import { ArrowLeftRight, BookOpen, ChevronDown, Languages, LogOut, Moon, Sun } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { signOut } from "@/actions/auth";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { SIDE_COOKIE } from "@/lib/auth/next-path.lib";
import { MENU, MENU_ITEM } from "./menu.lib";
import type { Side } from "./nav.client";
import { guideUrl } from "./nav.lib";
import { useSwitchLocale } from "./switches.client";

/** The way to their other side, for somebody who is a partner and an employee. Its words come from the server: nobody else gets them. */
export type OtherSide = { side: Side; href: string; label: string };

/** `groupUrl` comes from the server on every signed-in page, so no signed-out page or file holds the link. */
export function AccountMenu({ name, groupUrl, other: otherSide }: { name: string; groupUrl?: string; other?: OtherSide | null }) {
  const t = useTranslations("account");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const other = locale === "ar" ? "en" : "ar";
  const { switchTo } = useSwitchLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [pending, start] = useTransition();
  // Signing in leads back to the side they were on last (`landingPage`). Only for somebody with both.
  const here = otherSide && (otherSide.side === "team" ? "partner" : "team");
  useEffect(() => {
    if (here) document.cookie = `${SIDE_COOKIE}=${here}; path=/; max-age=31536000; samesite=lax`;
  }, [here]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("open")}
        className="flex h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full px-1.5 text-[13px] font-semibold text-(--s-text) transition-colors duration-150 hover:bg-(--s-hover) data-[state=open]:bg-(--s-hover)"
      >
        <Avatar name={name} />
        <bdi className="max-w-[180px] truncate max-[600px]:hidden">{name}</bdi>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className={`${MENU} w-60`}>
        <DropdownMenuLabel className="truncate px-2.5 text-[13px] font-bold text-(--s-ink)">
          <bdi>{name}</bdi>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {otherSide && (
          <DropdownMenuItem asChild className={MENU_ITEM}>
            <Link href={otherSide.href}>
              <ArrowLeftRight aria-hidden />
              {otherSide.label}
            </Link>
          </DropdownMenuItem>
        )}
        {groupUrl && (
          <DropdownMenuItem asChild className={MENU_ITEM}>
            <a href={groupUrl} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon aria-hidden />
              {t("whatsappGroup")}
            </a>
          </DropdownMenuItem>
        )}
        {/* The sidebar has it on wide screens. */}
        <DropdownMenuItem asChild className={`${MENU_ITEM} min-[1021px]:hidden`}>
          <a href={guideUrl(locale)} target="_blank" rel="noopener">
            <BookOpen aria-hidden />
            {tCommon("guide")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem lang={other} className={MENU_ITEM} onSelect={() => switchTo(other)}>
          <Languages aria-hidden />
          {other === "ar" ? "العربية" : "English"}
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Moon aria-hidden className="dark:hidden" />
          <Sun aria-hidden className="hidden dark:block" />
          <span className="dark:hidden">{tCommon("darkMode")}</span>
          <span className="hidden dark:inline">{tCommon("lightMode")}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={pending} className={MENU_ITEM} onSelect={() => start(() => signOut())}>
          <LogOut aria-hidden className="rtl:-scale-x-100" />
          {tCommon("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
