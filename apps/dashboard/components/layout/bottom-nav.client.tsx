"use client";

import { useMemo, useState } from "react";
import { Grid2x2, LayoutDashboard, Package, Search, ShoppingBag, Sparkles, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { selectMateShown, useMateStore } from "@/stores/mate.store";
import { useSidebarStore } from "@/stores/sidebar.store";
import type { AccountNavData } from "../dashboard/account-nav.lib";
import type { NavFeature } from "../dashboard/sidebar.config";
import {
  activeBottomNavKey,
  bottomNavAction,
  bottomNavEntries,
  bottomNavHiddenOn,
  bottomNavLinks,
  type BottomNavKey,
} from "./bottom-nav.lib";
import { openCommandPalette } from "./command-palette.lib";
import { MoreSheet } from "./more-sheet.client";
import { storeIdFromPath } from "@/lib/navigation/storeless-routes.lib";

/** The sidebar's icons for the same pages. */
const ICONS: Record<BottomNavKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  products: Package,
  ordersGroup: ShoppingBag,
};

const ITEM =
  "group flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold leading-tight text-(--s-subtle) no-underline transition-colors duration-150 hover:text-(--s-ink) focus-visible:outline-offset-0";
const ICON_WRAP = "grid h-7 w-12 place-items-center rounded-full transition-colors duration-150";

/**
 * Mobile bottom nav (owner, 2026-11-18; F-145 2026-12-13): Home, Orders,
 * Products, Search and More in a floating rounded bar, up to the width where the sidebar becomes a drawer
 * (1020px). Always shown while scrolling (owner, 2026-11-18). Hidden on pages
 * with their own bottom bar (`bottomNavHiddenOn`) and, in CSS, while a save or
 * bulk bar is open. While Tallaby Mate is on (`mateEnabled`, BottomNavData),
 * Mate takes Search's place (owner, 2026-12-09): the floating launcher steps
 * aside on these screens (app/globals.css) and the header's search icon opens
 * the palette. More opens a sheet of every other section plus the account
 * block (more-sheet.client.tsx).
 */
export function BottomNav({
  storeId: selectedStoreId,
  storeIds = [],
  mateEnabled = false,
  features,
  reportsLocked,
  account,
}: {
  storeId: string | null;
  /** The seller's own stores: on a /stores/<id>/… page the tabs follow that store (F-145d). */
  storeIds?: readonly string[];
  mateEnabled?: boolean;
  /** The seller's sidebar features, so More lists what the sidebar lists. */
  features: Partial<Record<NavFeature, boolean>>;
  /** The seller's plan lacks the paid reports (F-204). */
  reportsLocked: boolean;
  account: AccountNavData;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const storeId = storeIdFromPath(pathname, storeIds) ?? selectedStoreId;
  const entries = useMemo(() => bottomNavEntries(storeId), [storeId]);
  const links = useMemo(() => bottomNavLinks(entries), [entries]);
  const active = activeBottomNavKey(entries, links, pathname);
  const action = bottomNavAction(mateEnabled);
  const mateShown = useMateStore(selectMateShown);
  const toggleMate = useMateStore((state) => state.toggle);
  const setSidebarOpen = useSidebarStore((state) => state.setMobileOpen);
  const [moreOpen, setMoreOpen] = useState(false);
  // Close the sheet after navigating (adjusted while rendering, not in an effect).
  const [seenPathname, setSeenPathname] = useState(pathname);
  if (pathname !== seenPathname) {
    setSeenPathname(pathname);
    setMoreOpen(false);
  }
  if (bottomNavHiddenOn(pathname)) return null;
  const moreActive = active === "more" || moreOpen;

  const onMate = () => {
    setSidebarOpen(false);
    toggleMate();
  };

  return (
    <nav
      data-bottom-nav
      data-bottom-nav-mate={action === "mate" || undefined}
      aria-label={t("bottomNav.label")}
      className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-30 mx-auto max-w-[440px] rounded-[24px] border border-(--s-line) bg-(--s-glass-nav) p-1.5 shadow-(--s-shadow-menu) backdrop-blur-[14px] backdrop-saturate-[1.4] min-[1021px]:hidden print:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-5 gap-1 p-0">
        {links.map(({ key, href }) => {
          const Icon = ICONS[key];
          const isActive = key === active;
          return (
            <li key={key} className="min-w-0">
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(ITEM, isActive && "text-(--s-primary) hover:text-(--s-primary)")}
              >
                <span className={cn(ICON_WRAP, isActive ? "bg-(--s-hover)" : "group-hover:bg-(--s-fill)")}>
                  <Icon aria-hidden className="size-5" strokeWidth={isActive ? 2.25 : 1.9} />
                </span>
                <span className="max-w-full truncate">{t(key === "dashboard" ? "bottomNav.home" : `nav.${key}`)}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0">
          {action === "mate" ? (
            <button
              type="button"
              data-mate-nav-item
              onClick={onMate}
              aria-pressed={mateShown}
              aria-keyshortcuts="Control+I Meta+I"
              className={cn(ITEM, "w-full cursor-pointer border-0 bg-transparent", mateShown && "text-(--s-primary) hover:text-(--s-primary)")}
            >
              <span className={cn(ICON_WRAP, mateShown ? "bg-(--s-hover)" : "group-hover:bg-(--s-fill)")}>
                <Sparkles aria-hidden className="size-5" strokeWidth={mateShown ? 2.25 : 1.9} />
              </span>
              <span className="max-w-full truncate">{t("bottomNav.mate")}</span>
            </button>
          ) : (
            <button type="button" onClick={openCommandPalette} className={cn(ITEM, "w-full cursor-pointer border-0 bg-transparent")}>
              <span className={cn(ICON_WRAP, "group-hover:bg-(--s-fill)")}>
                <Search aria-hidden className="size-5" strokeWidth={1.9} />
              </span>
              <span className="max-w-full truncate">{t("bottomNav.search")}</span>
            </button>
          )}
        </li>
        <li className="min-w-0">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              setMoreOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-current={active === "more" ? "page" : undefined}
            className={cn(ITEM, "w-full cursor-pointer border-0 bg-transparent", moreActive && "text-(--s-primary) hover:text-(--s-primary)")}
          >
            <span className={cn(ICON_WRAP, moreActive ? "bg-(--s-hover)" : "group-hover:bg-(--s-fill)")}>
              <Grid2x2 aria-hidden className="size-5" strokeWidth={moreActive ? 2.25 : 1.9} />
            </span>
            <span className="max-w-full truncate">{t("bottomNav.more")}</span>
          </button>
        </li>
      </ul>
      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} storeId={storeId} features={features} reportsLocked={reportsLocked} account={account} />
    </nav>
  );
}
