"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Menu, Search } from "lucide-react";
import { IconButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import type { SetupNextStep } from "@/app/[locale]/(main)/_components/setup-next-step.lib";
import { CommandPalette } from "./command-palette.client";
import type { PaletteFeatures } from "./command-palette-pages.lib";
import { OPEN_COMMAND_PALETTE_EVENT } from "./command-palette.lib";
import { HEADER_ROUND_BUTTON } from "./header-button.lib";
import { HeaderNextStep } from "./header-next-step.client";
import { NotificationBell } from "./notification-bell.client";

/** The user agent never changes during a visit, so there is nothing to subscribe to. */
const subscribeNever = () => () => {};
const isMacClient = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/**
 * The top bar (`.top`). Language, theme and install app are in the sidebar's
 * profile menu on every screen (owner, 2026-12-13, F-145). No page title or
 * breadcrumb (owner, 2026-11-27), and no wallet pill (owner, 2026-11-29: the
 * wallet stays in the sidebar).
 */
export function DashboardHeader({
  storeLink,
  storeId,
  setupNextStep,
  userId,
  pushPublicKey,
  paletteFeatures,
  staffOnly = false,
}: {
  storeLink: { url: string; host: string; href: string } | null;
  /** The selected store (navigation only): where the palette's Products links go (F-87c). */
  storeId: string | null;
  /** The selected store's next home setup step, or done (setup-next-step.lib.ts). */
  setupNextStep: SetupNextStep | null;
  /** The signed-in seller (getSessionUser), for the bell's realtime topic only. */
  userId: string | null;
  /** The phone alerts public key, or null while they are off (the bell's switch for this device). */
  pushPublicKey: string | null;
  /** The sidebar's feature flags for the selected store, and phone alerts: the palette lists pages under the same rules. */
  paletteFeatures: PaletteFeatures;
  /** A user with only shared stores (F-09c): just the menu button; no search, bell or setup step of a seller account. */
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
        "relative z-30 flex h-[68px] items-center gap-2.5 px-(--s-pad-page) max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:gap-1.5 max-[600px]:px-2.5 min-[1021px]:h-(--s-h-topbar) print:hidden",
      )}
    >
      <IconButton onClick={() => setMobileOpen(true)} aria-label={t("openMenu")} className={cn(HEADER_ROUND_BUTTON, "min-[1021px]:hidden")}>
        <Menu />
      </IconButton>

      {/* The next setup step (owner, 2026-11-18; "Visit store" is the sidebar's eye since 2026-11-27). Always rendered: it keeps the actions at the end. */}
      <div className="mx-auto flex min-w-0 flex-[1_1_0] justify-center max-[720px]:justify-start">
        {!staffOnly && <HeaderNextStep key={storeId ?? "none"} initial={setupNextStep} storeHref={storeLink?.href ?? null} />}
      </div>

      {!staffOnly && (

      <div className="flex shrink-0 items-center gap-1">
        {/* Desktop: a field-like Search button (F-145e). Phones keep the bottom nav's Search (or this header's icon while Mate holds it). */}
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label={t("searchHint")}
          title={t("searchHint")}
          className="me-1 hidden h-(--s-h-md) w-[220px] cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) pe-1.5 ps-3.5 text-(--s-subtle) transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) min-[1021px]:flex"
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
      </div>
      )}

      {!staffOnly && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} storeId={storeId} features={paletteFeatures} />}
    </header>
  );
}
