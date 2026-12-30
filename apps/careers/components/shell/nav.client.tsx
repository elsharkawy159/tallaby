"use client";

import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { isActiveLink, navItems, type NavKey } from "./nav.lib";

const ROW =
  "flex min-h-(--s-h-nav) w-full items-center gap-[11px] rounded-xl px-3 py-[5px] text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const ROW_ACTIVE = "bg-primary font-bold text-primary-foreground hover:bg-primary hover:text-primary-foreground";

export function SidebarNav({ keys }: { keys: NavKey[] }) {
  const t = useTranslations("team.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="flex-1 overflow-y-auto px-3 py-2">
      <ul className="flex flex-col gap-1">
        {navItems(keys).map(({ key, href, icon: Icon }) => {
          const active = isActiveLink(href, pathname);
          return (
            <li key={key}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(ROW, active && ROW_ACTIVE)}>
                <Icon aria-hidden className="size-[17px] shrink-0" />
                <span className="min-w-0 truncate">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Phones and tablets: the same places, at the bottom. */
export function BottomNav({ keys }: { keys: NavKey[] }) {
  const t = useTranslations("team.nav");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-(--s-line) bg-(--s-surface) pb-[env(safe-area-inset-bottom)] min-[1021px]:hidden"
    >
      <ul className="mx-auto grid max-w-[640px] auto-cols-fr grid-flow-col">
        {navItems(keys).map(({ key, href, icon: Icon }) => {
          const active = isActiveLink(href, pathname);
          return (
            <li key={key} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-tight max-[340px]:text-[9px] text-(--s-subtle) no-underline", active && "text-(--s-link)")}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
