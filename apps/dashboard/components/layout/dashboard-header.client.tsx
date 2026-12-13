"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, Search } from "lucide-react";
import { IconButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import type { SetupNextStep } from "@/app/[locale]/(main)/_components/setup-next-step.lib";
import { CommandPalette } from "./command-palette.client";
import { OPEN_COMMAND_PALETTE_EVENT } from "./command-palette.lib";
import { HEADER_ROUND_BUTTON } from "./header-button.lib";
import { HeaderNextStep } from "./header-next-step.client";
import { InstallAppButton } from "./install-app-button.client";
import { LanguageToggle } from "./language-toggle.client";
import { NotificationBell } from "./notification-bell.client";
import { ThemeToggle } from "./theme-toggle.client";

/**
 * The top bar (`.top`). It follows the design's widths: up to 1020px the
 * labels go, and at 600px and below the language, theme and install buttons
 * move into the sidebar drawer. No page title or breadcrumb (owner, 2026-11-27),
 * and no wallet pill (owner, 2026-11-29: the wallet stays in the sidebar).
 */
export function DashboardHeader({
  storeLink,
  storeId,
  setupNextStep,
  userId,
  pushPublicKey,
  selfDelivery,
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
  /** The selected store ships its orders itself: the palette lists "Your own riders", as the sidebar does. */
  selfDelivery: boolean;
}) {
  const t = useTranslations("header");
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // The search button is hidden for now (owner, 2026-11-18), so its OS shortcut hint is too; Ctrl/⌘K still works.
  // The shortcut hint depends on the OS; resolve after mount to keep SSR markup stable.
  // const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    // setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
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
        "relative z-30 flex h-[68px] items-center gap-2.5 px-7 max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:gap-1.5 max-[600px]:px-2.5 min-[1021px]:h-[60px] print:hidden",
      )}
    >
      <IconButton onClick={() => setMobileOpen(true)} aria-label={t("openMenu")} className={cn(HEADER_ROUND_BUTTON, "min-[1021px]:hidden")}>
        <Menu />
      </IconButton>

      {/* The next setup step (owner, 2026-11-18; "Visit store" is the sidebar's eye since 2026-11-27). Always rendered: it keeps the actions at the end. */}
      <div className="mx-auto flex min-w-0 flex-[1_1_0] justify-center max-[720px]:justify-start">
        <HeaderNextStep key={storeId ?? "none"} initial={setupNextStep} storeHref={storeLink?.href ?? null} />
      </div>

      {/* Search hidden for now (owner, 2026-11-18): Ctrl/⌘K and the bottom nav's Search still open the palette.
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label={t("searchHint")}
        className="mx-auto flex h-[42px] min-w-0 max-w-[420px] flex-[1_1_0] cursor-pointer items-center gap-2.5 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) pe-2 ps-3.5 text-[#8aa0a6] transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) max-[720px]:max-w-none max-[600px]:h-10 max-[600px]:px-3"
      >
        <Search aria-hidden className="size-[18px] shrink-0" />
        <span className="min-w-0 flex-1 truncate text-start text-[13.5px] max-[600px]:hidden">{t("searchHint")}</span>
        <kbd
          dir="ltr"
          className="whitespace-nowrap rounded-lg border border-(--s-field) bg-(--s-fill) px-2 py-0.5 font-montserrat text-[11px] font-semibold text-(--s-subtle) max-[720px]:hidden"
        >
          {isMac ? "⌘" : "Ctrl"} K
        </kbd>
      </button>
      */}

      <div className="flex shrink-0 items-center gap-1">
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

        <div className="flex items-center gap-1 max-[600px]:hidden">
          <InstallAppButton />
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} storeId={storeId} selfDelivery={selfDelivery} />
    </header>
  );
}
