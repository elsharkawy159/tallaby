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
import { CollapsedTip } from "./collapsed-tip.client";

/* Sidebar.tsx's NAV_ITEM look, so the second panel reads as the same list. */
const ITEM =
  "flex min-h-(--s-h-nav) w-full items-center gap-[11px] rounded-xl px-3 py-[5px] text-start text-(length:--s-fs-lead) font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) aria-[current=page]:bg-primary aria-[current=page]:font-bold aria-[current=page]:text-primary-foreground aria-[current=page]:shadow-(--s-shadow-nav) [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-(--s-subtle) aria-[current=page]:[&_svg]:text-current";
const DANGER = "text-destructive hover:text-destructive [&_svg]:text-destructive";

/**
 * The sidebar's Store settings panel, on desktop and in the phone drawer (owner, 2026-12-29, F-191):
 * a back row, then the settings pages in their groups (store-settings-menu.lib.ts). In the 76px rail
 * every row is an icon with its name in a tooltip.
 */
export function SettingsPanel({
  storeId,
  phoneAlerts,
  staff = null,
  isCollapsed,
  onBack,
  onNavigate,
  backRef,
}: {
  storeId: string;
  phoneAlerts: boolean;
  /** In a store shared with the user (F-09d): the role's permissions; owner-only pages are hidden. */
  staff?: { permissions: readonly StaffPermission[] } | null;
  isCollapsed: boolean;
  onBack: () => void;
  /** Closes the phone drawer: a tap on the current page (or a `#section` of it) does not change the path. */
  onNavigate?: () => void;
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
  const backLabel = `${t("nav.backToMenu")}: ${title}`;
  const tip = (label: string, row: React.ReactElement) => (isCollapsed ? <CollapsedTip label={label}>{row}</CollapsedTip> : row);

  return (
    <div className="flex flex-col gap-px">
      {tip(
        t("nav.backToMenu"),
        <button
          ref={backRef}
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className={cn(
            "mb-1 flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-2 text-start text-(length:--s-fs-sub) font-bold text-(--s-ink) transition-colors duration-150 hover:bg-(--s-hover)",
            isCollapsed && "justify-center px-0",
          )}
        >
          {/* Points back: left in LTR, right in RTL. */}
          <ChevronLeft aria-hidden className="size-5 shrink-0 text-(--s-subtle) rtl:-scale-x-100" />
          {!isCollapsed && <span className="min-w-0 flex-1 truncate">{title}</span>}
        </button>,
      )}
      <ul className="flex flex-col gap-px">
        {groups.map((group, index) => (
          <Fragment key={group.key}>
            {!isCollapsed ? (
              <li className="px-3 pb-1.5 pt-3.5 text-[11.5px] font-bold text-(--s-faint) first:pt-1.5">
                {t(`storeSettingsMenu.groups.${group.key}`)}
              </li>
            ) : (
              index > 0 && <li role="separator" className="mx-1.5 my-2 h-px bg-(--s-line-soft)" />
            )}
            {group.items.map(({ key, href, icon: Icon, danger }) => {
              const label = t(`storeSettingsMenu.${key}`);
              return (
                <li key={key}>
                  {tip(
                    label,
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-label={isCollapsed ? label : undefined}
                      aria-current={key === activeKey ? "page" : undefined}
                      className={cn(ITEM, danger && DANGER, isCollapsed && "justify-center px-0")}
                    >
                      <Icon aria-hidden />
                      {!isCollapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                    </Link>,
                  )}
                </li>
              );
            })}
          </Fragment>
        ))}
      </ul>
    </div>
  );
}
