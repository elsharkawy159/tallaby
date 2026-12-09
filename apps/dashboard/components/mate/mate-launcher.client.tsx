"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { bottomNavHiddenOn } from "@/components/layout/bottom-nav.lib";
import { cn } from "@/lib/utils";
import { selectMateShown, useMateStore } from "@/stores/mate.store";

// The panel's code loads on the first open, so the dashboard's first load doesn't grow.
const MatePanel = dynamic(() => import("./mate-panel.client").then((module) => module.MatePanel), { ssr: false });

const DESKTOP_QUERY = "(min-width: 1021px)";

/**
 * Tallaby Mate's launcher (ROADMAP.md F-135d, docs/plans/tallaby-mate.md §2):
 * a round button at the bottom end corner (above the bottom nav on phones),
 * hidden while the panel is open. ⌘/Ctrl + I opens and closes Mate. Rendered
 * only while the `mate_enabled` switch is on (MateData).
 */
export function MateLauncher({ initialPoints, selectedStoreId }: { initialPoints: number | null; selectedStoreId: string | null }) {
  const t = useTranslations("mate.panel");
  const pathname = usePathname();
  const shown = useMateStore(selectMateShown);
  const setOpen = useMateStore((state) => state.setOpen);
  const toggle = useMateStore((state) => state.toggle);
  const setAvailable = useMateStore((state) => state.setAvailable);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);
  const wasShown = useRef(false);

  // On while mounted. A sheet left open on a phone doesn't come back on the next visit.
  useEffect(() => {
    if (!window.matchMedia(DESKTOP_QUERY).matches) setOpen(false);
    setAvailable(true);
    return () => setAvailable(false);
  }, [setAvailable, setOpen]);

  // Load the panel on the first open, then keep it (and its chat) mounted.
  if (shown && !loaded) setLoaded(true);

  // Back to the launcher on close, when focus was in the panel (or nowhere); to
  // the bottom nav's Mate button where it replaces the launcher (phones).
  useEffect(() => {
    if (wasShown.current && !shown) {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest("[data-mate-panel]")) {
        requestAnimationFrame(() => {
          const launcher = launcherRef.current;
          if (launcher && launcher.getClientRects().length > 0) launcher.focus();
          else document.querySelector<HTMLElement>("[data-mate-nav-item]")?.focus();
        });
      }
    }
    wasShown.current = shown;
  }, [shown]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "i") return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  // Pages with their own bottom bar on phones (product form, ad flow) hide the bottom nav; the launcher steps aside too.
  const hideOnPhone = bottomNavHiddenOn(pathname);

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        data-mate-launcher
        onClick={() => setOpen(true)}
        aria-label={t("open")}
        aria-keyshortcuts="Control+I Meta+I"
        title={t("open")}
        className={cn(
          "fixed end-4 bottom-[calc(92px+env(safe-area-inset-bottom,0px))] z-40 grid size-12 cursor-pointer place-items-center rounded-full border-0 bg-(--s-solid) text-(--s-solid-fg) shadow-(--s-shadow-nav) transition-[background-color,opacity,scale] duration-200 hover:bg-(--s-solid-hover) active:scale-95 motion-reduce:transition-none min-[1021px]:end-5 min-[1021px]:bottom-5 min-[1021px]:z-[39] print:hidden",
          shown && "pointer-events-none scale-90 opacity-0",
          hideOnPhone && "max-[1020px]:hidden",
        )}
        tabIndex={shown ? -1 : undefined}
        aria-hidden={shown || undefined}
      >
        <Sparkles aria-hidden className="size-[22px]" />
      </button>
      {loaded && (
        <MatePanel open={shown} onClose={() => setOpen(false)} initialPoints={initialPoints} selectedStoreId={selectedStoreId} />
      )}
    </>
  );
}
