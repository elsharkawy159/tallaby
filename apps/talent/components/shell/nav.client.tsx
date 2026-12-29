"use client";

import { Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { BOTTOM_NAV, isActiveLink, SIDEBAR } from "./nav.lib";

const ROW =
  "flex min-h-(--s-h-nav) w-full items-center gap-[11px] rounded-xl px-3 py-[5px] text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const ROW_ACTIVE = "bg-primary font-bold text-primary-foreground hover:bg-primary hover:text-primary-foreground";

export function SidebarNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-2.5">
      {SIDEBAR.map(({ title, links }) => (
        <div key={title}>
          <h2 className="px-3 pb-1.5 text-[11px] font-semibold text-(--s-faint)">{t(title)}</h2>
          <ul className="flex flex-col gap-0.5">
            {links.map(({ key, href, icon: Icon }) => {
              const active = isActiveLink(href, pathname);
              return (
                <li key={key}>
                  <Link href={href} aria-current={active ? "page" : undefined} className={cn(ROW, active && ROW_ACTIVE)}>
                    <Icon aria-hidden className={cn("size-[18px] shrink-0 text-(--s-subtle)", active && "text-current")} />
                    <span className="min-w-0 truncate">{t(key)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Names that fit a fifth of a small phone. */
const SHORT = { portfolio: "portfolioShort", profile: "profileShort" } as const;

/** Phones and tablets: the five places, at the bottom. */
export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-(--s-line) bg-(--s-surface) pb-[env(safe-area-inset-bottom)] min-[1021px]:hidden"
    >
      <ul className="mx-auto grid max-w-[640px] grid-cols-5">
        {BOTTOM_NAV.map(({ key, href, icon: Icon }) => {
          const active = isActiveLink(href, pathname);
          return (
            <li key={key} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-[58px] flex-col items-center justify-center gap-1 px-0.5 text-[10.5px] font-semibold text-(--s-subtle) no-underline", active && "text-(--s-link)")}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{t(key in SHORT ? SHORT[key as keyof typeof SHORT] : key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The gear in the phone's top bar. */
export function SettingsLink() {
  const t = useTranslations("nav");
  const active = isActiveLink("/dashboard/settings", usePathname());
  return (
    <Link
      href="/dashboard/settings"
      aria-label={t("settings")}
      aria-current={active ? "page" : undefined}
      className={cn("grid size-10 place-items-center rounded-[11px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink)", active && "text-(--s-link)")}
    >
      <Settings aria-hidden className="size-[18px]" />
    </Link>
  );
}
