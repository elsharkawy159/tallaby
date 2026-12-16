"use client";

import { Fragment, type Ref } from "react";
import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import type { StaffPermission } from "@workspace/lib/staff";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  activeStoreSettingsKey,
  storeSettingsMenu,
} from "@/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib";

/* Sidebar.tsx's NAV_ITEM look, so the second panel reads as the same list. */
const ITEM =
  "flex min-h-10 w-full items-center gap-[11px] rounded-xl px-3 py-[7px] text-start text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) aria-[current=page]:bg-primary aria-[current=page]:font-bold aria-[current=page]:text-primary-foreground aria-[current=page]:shadow-(--s-shadow-nav) [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-(--s-subtle) aria-[current=page]:[&_svg]:text-current";
const DANGER = "text-destructive hover:text-destructive [&_svg]:text-destructive";

/**
 * The phone drawer's Store settings panel (owner, 2026-12-13, "like Vercel's
 * sidebar"): tapping Store settings in the drawer swaps the list for the
 * settings pages, in the settings frame's four groups (store-settings-menu.lib.ts),
 * with a back row on top. Desktop and the icon rail keep the plain link.
 */
export function SettingsDrawerPanel({
  storeId,
  phoneAlerts,
  staff = null,
  onBack,
  onNavigate,
  backRef,
}: {
  storeId: string;
  phoneAlerts: boolean;
  /** In a store shared with the user (F-09d): the role's permissions; owner-only pages are hidden. */
  staff?: { permissions: readonly StaffPermission[] } | null;
  onBack: () => void;
  /** Closes the drawer: a tap on the current page (or a `#section` of it) does not change the path. */
  onNavigate: () => void;
  backRef: Ref<HTMLButtonElement>;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const groups = storeSettingsMenu(storeId, { phoneAlerts, staff });
  const activeKey = activeStoreSettingsKey(
    groups.flatMap((group) => group.items),
    pathname,
  );
  const title = t("nav.settingsGroup");

  return (
    <div className="flex flex-col gap-px">
      <button
        ref={backRef}
        type="button"
        onClick={onBack}
        aria-label={`${t("nav.backToMenu")}: ${title}`}
        className="mb-1 flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-2 text-start text-[14px] font-bold text-(--s-ink) transition-colors duration-150 hover:bg-(--s-hover)"
      >
        {/* Points back: left in LTR, right in RTL. */}
        <ChevronLeft aria-hidden className="size-5 shrink-0 text-(--s-subtle) rtl:-scale-x-100" />
        <span className="min-w-0 flex-1 truncate">{title}</span>
      </button>
      <ul className="flex flex-col gap-px">
        {groups.map((group) => (
          <Fragment key={group.key}>
            <li className="px-3 pb-1.5 pt-3.5 text-[11.5px] font-bold text-(--s-faint) first:pt-1.5">
              {t(`storeSettingsMenu.groups.${group.key}`)}
            </li>
            {group.items.map(({ key, href, icon: Icon, danger }) => (
              <li key={key}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={key === activeKey ? "page" : undefined}
                  className={cn(ITEM, danger && DANGER)}
                >
                  <Icon aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{t(`storeSettingsMenu.${key}`)}</span>
                </Link>
              </li>
            ))}
          </Fragment>
        ))}
      </ul>
    </div>
  );
}
