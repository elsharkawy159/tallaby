"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Menu, Search } from "lucide-react";
import { IconButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import { AccountMenu } from "./account-menu.client";
import type { AccountMenuData } from "./account-menu.server";
import { CommandPalette } from "./command-palette.client";
import type { PaletteFeatures } from "./command-palette-pages.lib";
import { OPEN_COMMAND_PALETTE_EVENT } from "./command-palette.lib";
import { HEADER_ROUND_BUTTON } from "./header-button.lib";
import { NotificationBell } from "./notification-bell.client";

/** The user agent never changes during a visit, so there is nothing to subscribe to. */
const subscribeNever = () => () => {};
const isMacClient = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/**
 * The top bar (`.top`): the search in the middle on desktop, then the bell and
 * the account menu at the end (owner, 2026-12-30). No page title or breadcrumb
 * (owner, 2026-11-27), no wallet pill (owner, 2026-11-29: the wallet stays in
 * the sidebar) and no "Next step" button (owner, 2026-12-30: Home shows it).
 */
export function DashboardHeader({
  accountMenu,
  storeId,
  userId,
  pushPublicKey,
  paletteFeatures,
  staffOnly = false,
}: {
  accountMenu: AccountMenuData;
  /** The selected store (navigation only): where the palette's Products links go (F-87c). */
  storeId: string | null;
  /** The signed-in seller (getSessionUser), for the bell's realtime topic only. */
  userId: string | null;
  /** The phone alerts public key, or null while they are off (the bell's switch for this device). */
  pushPublicKey: string | null;
  /** The sidebar's feature flags for the selected store, and phone alerts: the palette lists pages under the same rules. */
  paletteFeatures: PaletteFeatures;
  /** A user with only shared stores (F-09c): the menu button and the account menu; no search or bell of a seller account. */
  staffOnly?: boolean;
}) {
  const t = useTranslations("header");
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // The shortcut hint depends on the OS: "Ctrl" on the server and in the first render, so SSR markup stays stable.
  const isMac = useSyncExternalStore(subscribeNever, isMacClient, () => false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    // The mobile bottom nav's Search opens this same palette.
    const onOpenPalette = () => setPaletteOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenPalette);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenPalette);
    };
  }, []);

  return (
    <header
      className={cn(
        // In the page flow on every screen, so it scrolls away (phones: owner, 2026-11-28; desktop: owner, 2026-12-04).
        // The pages' sticky bars stick to the top instead: 4px down on desktop, inside the viewport frame (MainContentWrapper).
        "relative z-30 flex h-[68px] items-center gap-2.5 px-(--s-pad-page) max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:gap-1.5 max-[600px]:px-2.5 min-[1021px]:grid min-[1021px]:h-(--s-h-topbar) min-[1021px]:grid-cols-[1fr_minmax(0,440px)_1fr] print:hidden",
      )}
    >
      <IconButton onClick={() => setMobileOpen(true)} aria-label={t("openMenu")} className={cn(HEADER_ROUND_BUTTON, "min-[1021px]:hidden")}>
        <Menu />
      </IconButton>

      {/* Desktop: a field-like Search button in the middle column (F-145e; centred: owner, 2026-12-30). Phones keep the bottom nav's Search (or this header's icon while Mate holds it). */}
      {!staffOnly && (
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label={t("searchHint")}
          title={t("searchHint")}
          className="col-start-2 hidden h-(--s-h-md) w-full cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) pe-1.5 ps-3.5 text-(--s-subtle) transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) min-[1021px]:flex"
        >
          <Search aria-hidden className="size-[17px] shrink-0" />
          <span className="min-w-0 flex-1 truncate text-start text-[13px]">{t("search")}</span>
          <kbd
            dir="ltr"
            className="whitespace-nowrap rounded-lg border border-(--s-field) bg-(--s-fill) px-2 py-0.5 font-montserrat text-[11px] font-semibold text-(--s-subtle)"
          >
            {isMac ? "⌘" : "Ctrl"} K
          </kbd>
        </button>
      )}

      <div className="col-start-3 ms-auto flex shrink-0 items-center gap-1.5 min-[1021px]:gap-2">
        {!staffOnly && (
          <>
            {/* Phones and tablets while Tallaby Mate holds the bottom nav's fourth spot: shown by app/globals.css ([data-bottom-nav-mate]). */}
            <IconButton
              data-header-search
              onClick={() => setPaletteOpen(true)}
              aria-label={t("searchHint")}
              title={t("searchHint")}
              className={cn(HEADER_ROUND_BUTTON, "hidden")}
            >
              <Search />
            </IconButton>
            <NotificationBell userId={userId} pushPublicKey={pushPublicKey} storeId={storeId} />
          </>
        )}
        <AccountMenu data={accountMenu} phoneAlerts={pushPublicKey !== null} />
      </div>

      {!staffOnly && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} storeId={storeId} features={paletteFeatures} />}
    </header>
  );
}
