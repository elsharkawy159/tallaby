"use client";

import { cn } from "@/lib/utils";
import { selectMateShown, useMateStore } from "@/stores/mate.store";
import { useSidebarStore } from "@/stores/sidebar.store";

interface MainContentWrapperProps {
  children: React.ReactNode;
}

export function MainContentWrapper({ children }: MainContentWrapperProps) {
  const { isCollapsed } = useSidebarStore();
  // Tallaby Mate open on desktop: the page and its frame end at the panel's edge, 376px
  // from the end (372px + .seller-panel's me-1), as they start at the sidebar's edge
  // (components/mate/mate-panel.client.tsx). Closed or off: unchanged.
  const mateShown = useMateStore(selectMateShown);

  // min-w-0 lets wide content (tables) scroll inside the page instead of
  // stretching it past the viewport. The mobile menu button lives in
  // DashboardHeader, rendered as this wrapper's first child.
  // data-shell-content: up to 1020px it slides aside while the drawer is
  // open (app/globals.css "Mobile drawer").
  return (
    <>
      <div
        data-shell-content
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-[margin] duration-300 ease-[cubic-bezier(.2,.7,.2,1)]",
          isCollapsed ? "min-[1021px]:ms-[76px]" : "min-[1021px]:ms-(--s-w-sidebar)",
          mateShown && "min-[1021px]:me-[372px]"
        )}
      >
        {children}
        {/* Desktop viewport frame (owner, 2026-11-27): a fixed rounded box 4px in
            from the top, bottom and end, starting at the sidebar's edge. Its border
            is the panel's border, and its huge spread shadow paints the frame
            colour around it, so page content scrolling into the 4px margins is
            hidden and the rounded corners always show. The window still scrolls
            (scroll reset on navigation, window.scrollTo and the header's scrolled
            state keep working). z-[35]: above the header (z-30) and page sticky
            bars (z-20), below the sidebar, floating bars (z-40) and pop-ups (z-50). */}
        <div
          aria-hidden
          data-dark-frame
          className={cn(
            "pointer-events-none fixed inset-y-1 z-[35] hidden rounded-3xl border border-(--s-line) shadow-[0_0_0_100vmax_var(--s-frame)] transition-[inset-inline-start,inset-inline-end] duration-300 ease-[cubic-bezier(.2,.7,.2,1)] min-[1021px]:block print:hidden",
            isCollapsed ? "start-[76px]" : "start-(--s-w-sidebar)",
            mateShown ? "end-[376px]" : "end-1"
          )}
        />
      </div>
      {/* Up to 1020px, while the drawer is open: the same frame around the pushed
          page, so it reads as a rounded card on the drawer's colour. Outside the
          wrapper because the wrapper is translated then, and a fixed box inside it
          would move with its content. Moves and fades in app/globals.css
          "Mobile drawer". z-[45]: over the page, the header and the bottom nav,
          under the drawer (z-50); taps pass through to the tap layer (z-40). */}
      <div
        aria-hidden
        data-drawer-card
        data-dark-frame
        className="pointer-events-none fixed inset-y-3 start-0 z-[45] w-screen rounded-3xl border border-(--s-line) shadow-[0_0_28px_rgb(13_55_67/0.1),0_0_0_100vmax_var(--s-frame)] min-[1021px]:hidden print:hidden"
      />
    </>
  );
}
