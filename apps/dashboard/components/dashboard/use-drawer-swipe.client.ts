"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Up to here the sidebar is a drawer (the shell's breakpoint). */
const DRAWER_QUERY = "(max-width: 1020px)";
/** Movement before the gesture is judged horizontal or vertical. */
const LOCK_PX = 10;
/** Horizontal only when clearly more sideways than up or down. */
const LOCK_RATIO = 1.2;
/** Released past this share of the drawer's width, it snaps to the other state. */
const SNAP_SHARE = 0.35;
/** A flick faster than this (px/ms) wins over the distance. */
const FLICK_SPEED = 0.4;
/** A finger that rested this long (ms) before lifting is not a flick. */
const FLICK_MAX_REST = 80;

/** Where a sideways swipe belongs to something else. */
const IGNORE_SELECTOR = [
  "input",
  "textarea",
  "select",
  '[contenteditable=""]',
  '[contenteditable="true"]',
  "[role=dialog]",
  "[data-vaul-drawer]",
  "[data-radix-popper-content-wrapper]",
  "[data-no-drawer-swipe]",
].join(",");

/** The finger started on something that scrolls sideways (a table, a tab strip). */
function inHorizontalScroller(target: Element | null): boolean {
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth) {
      const overflowX = getComputedStyle(el).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

/**
 * Swipe to open and close the mobile drawer (owner, 2026-11-28). The drawer
 * and the pushed page follow the finger through one CSS variable, `--drawer-p`
 * (0 closed … 1 open) on <html>, written once per frame, plus a
 * `data-drawer-dragging` attribute that turns their transitions off. React
 * hears about it only on release (`setOpen`), so a drag renders nothing.
 * The opening direction is the reading direction: left to right in English,
 * right to left in Arabic. CSS: app/globals.css "Mobile drawer".
 */
export function useDrawerSwipe({
  drawerRef,
  open,
  setOpen,
}: {
  drawerRef: RefObject<HTMLElement | null>;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  // Read by the listeners, which are added once.
  const state = useRef({ open, setOpen });
  useEffect(() => {
    state.current = { open, setOpen };
  });

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia(DRAWER_QUERY);

    let tracking = false; // a touch that may become a drag
    let dragging = false; // locked horizontal: the drawer follows the finger
    let startOpen = false;
    let x0 = 0;
    let y0 = 0;
    let dir = 1; // +1 when opening moves right (LTR), -1 in RTL
    let width = 1;
    let progress = 0;
    // The last two samples, for the release speed.
    let lastDx = 0;
    let lastT = 0;
    let prevDx = 0;
    let prevT = 0;
    let frame = 0;

    const write = () => {
      frame = 0;
      root.style.setProperty("--drawer-p", String(progress));
    };

    const reset = () => {
      tracking = false;
      dragging = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    /** Lands the drawer: the final state goes on <html> in the same frame the drag styles leave, so it animates from where the finger let go. */
    const settle = (nextOpen: boolean) => {
      root.dataset.drawer = nextOpen ? "open" : "closed";
      delete root.dataset.drawerDragging;
      root.style.removeProperty("--drawer-p");
      if (nextOpen !== state.current.open) state.current.setOpen(nextOpen);
    };

    const onStart = (event: TouchEvent) => {
      reset();
      if (event.touches.length !== 1 || !media.matches) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(IGNORE_SELECTOR)) return;
      // A sheet or dialog is open over the page: its own gestures win.
      if (document.querySelector("[role=dialog][data-state=open]")) return;
      const touch = event.touches[0]!;
      tracking = true;
      startOpen = state.current.open;
      x0 = touch.clientX;
      y0 = touch.clientY;
      lastT = prevT = event.timeStamp;
      lastDx = prevDx = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (!tracking) return;
      const touch = event.touches[0];
      if (!touch) return;
      const rawDx = touch.clientX - x0;
      const dy = touch.clientY - y0;
      if (!dragging) {
        if (Math.abs(rawDx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        dir = root.dir === "rtl" ? -1 : 1;
        const dx = rawDx * dir;
        // Vertical, the wrong way for this state, or on a sideways scroller: not ours.
        if (
          Math.abs(rawDx) <= Math.abs(dy) * LOCK_RATIO ||
          (startOpen ? dx > 0 : dx < 0) ||
          inHorizontalScroller(event.target instanceof Element ? event.target : null)
        ) {
          tracking = false;
          return;
        }
        dragging = true;
        width = drawerRef.current?.offsetWidth || 280;
        root.dataset.drawerDragging = "";
      }
      const dx = rawDx * dir;
      progress = Math.min(1, Math.max(0, (startOpen ? 1 : 0) + dx / width));
      prevDx = lastDx;
      prevT = lastT;
      lastDx = dx;
      lastT = event.timeStamp;
      if (!frame) frame = requestAnimationFrame(write);
    };

    const onEnd = (event: TouchEvent) => {
      if (!dragging) {
        tracking = false;
        return;
      }
      const elapsed = lastT - prevT;
      const speed =
        elapsed > 0 && event.timeStamp - lastT < FLICK_MAX_REST
          ? (lastDx - prevDx) / elapsed
          : 0;
      let nextOpen: boolean;
      if (Math.abs(speed) > FLICK_SPEED) nextOpen = speed > 0;
      else nextOpen = startOpen ? progress > 1 - SNAP_SHARE : progress > SNAP_SHARE;
      reset();
      settle(nextOpen);
    };

    const onCancel = () => {
      if (dragging) {
        reset();
        settle(startOpen);
      } else reset();
    };

    const passive = { passive: true } as const;
    document.addEventListener("touchstart", onStart, passive);
    document.addEventListener("touchmove", onMove, passive);
    document.addEventListener("touchend", onEnd, passive);
    document.addEventListener("touchcancel", onCancel, passive);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onCancel);
      if (frame) cancelAnimationFrame(frame);
      delete root.dataset.drawerDragging;
      root.style.removeProperty("--drawer-p");
    };
  }, [drawerRef]);

  // The menu button, Escape, the X, a tap on the page and navigation all go
  // through the store; mirror it on <html> for the CSS.
  useEffect(() => {
    document.documentElement.dataset.drawer = open ? "open" : "closed";
  }, [open]);
  useEffect(
    () => () => {
      delete document.documentElement.dataset.drawer;
    },
    [],
  );
}
