"use client";

import { ChevronDown, Languages, LogOut, Moon, Sun } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { signOut } from "@/actions/auth";
import { Avatar } from "@/components/ui/avatar";
import { useSwitchLocale } from "./switches.client";

const ITEM = "min-h-10 gap-2.5 rounded-xl px-2.5 text-[13px] font-medium text-(--s-text) no-underline focus:bg-(--s-hover) focus:text-(--s-ink) [&_svg]:size-[17px] [&_svg:not([class*='text-'])]:text-(--s-subtle)";

/** `groupUrl` comes from the server on every signed-in page, so no signed-out page or file holds the link. */
export function AccountMenu({ name, groupUrl }: { name: string; groupUrl: string }) {
  const t = useTranslations("account");
  const tCommon = useTranslations("common");
  const other = useLocale() === "ar" ? "en" : "ar";
  const { switchTo } = useSwitchLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [pending, start] = useTransition();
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
      <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-(--s-r-menu) border-(--s-line) bg-(--s-surface) p-1.5 shadow-(--s-shadow-menu)">
        <DropdownMenuLabel className="truncate px-2.5 text-[13px] font-bold text-(--s-ink)">
          <bdi>{name}</bdi>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={ITEM}>
          <a href={groupUrl} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon aria-hidden />
            {t("whatsappGroup")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem lang={other} className={ITEM} onSelect={() => switchTo(other)}>
          <Languages aria-hidden />
          {other === "ar" ? "العربية" : "English"}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Moon aria-hidden className="dark:hidden" />
          <Sun aria-hidden className="hidden dark:block" />
          <span className="dark:hidden">{tCommon("darkMode")}</span>
          <span className="hidden dark:inline">{tCommon("lightMode")}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={pending} className={ITEM} onSelect={() => start(() => signOut())}>
          <LogOut aria-hidden className="rtl:-scale-x-100" />
          {tCommon("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
