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
export const DRAWER_SWIPE_IGNORE = [
  "input",
  "textarea",
  "select",
  '[contenteditable=""]',
  '[contenteditable="true"]',
  "[role=dialog]",
  "[data-vaul-drawer]",
  "[data-radix-popper-content-wrapper]",
  "[data-no-drawer-swipe]",
];
const IGNORE_SELECTOR = DRAWER_SWIPE_IGNORE.join(",");

/** Every push drawer's state key on <html> (data-drawer, data-mate-drawer): while one is open, the others don't swipe. */
const DRAWER_STATE_KEYS = ["drawer", "mateDrawer"] as const;
type DrawerStateKey = (typeof DRAWER_STATE_KEYS)[number];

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
 * The opening direction is the reading direction for a drawer on the start
 * side (left to right in English, right to left in Arabic), the other way for
 * one on the end side. CSS: app/globals.css "Mobile drawer".
 *
 * The defaults are the sidebar's drawer. Tallaby Mate's drawer (end side)
 * passes its own keys, so the two never share a progress, and only closes by swipe.
 */
export function useDrawerSwipe({
  drawerRef,
  open,
  setOpen,
  side = "start",
  stateKey = "drawer",
  draggingKey = "drawerDragging",
  progressVar = "--drawer-p",
  openBySwipe = true,
  ignoreSelector = IGNORE_SELECTOR,
}: {
  drawerRef: RefObject<HTMLElement | null>;
  open: boolean;
  setOpen: (open: boolean) => void;
  /** The edge the drawer comes from. */
  side?: "start" | "end";
  /** Mirrors the state on <html> as `data-<key>` ("open" | "closed"). */
  stateKey?: DrawerStateKey;
  /** Set on <html> (`data-<key>`) while a finger drags. */
  draggingKey?: string;
  /** The progress (0 closed … 1 open) written inline on <html> while dragging. */
  progressVar?: string;
  /** false: a swipe only closes it. */
  openBySwipe?: boolean;
  ignoreSelector?: string;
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
      root.style.setProperty(progressVar, String(progress));
    };

    const reset = () => {
      tracking = false;
      dragging = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    /** Lands the drawer: the final state goes on <html> in the same frame the drag styles leave, so it animates from where the finger let go. */
    const settle = (nextOpen: boolean) => {
      root.dataset[stateKey] = nextOpen ? "open" : "closed";
      delete root.dataset[draggingKey];
      root.style.removeProperty(progressVar);
      if (nextOpen !== state.current.open) state.current.setOpen(nextOpen);
    };

    const onStart = (event: TouchEvent) => {
      reset();
      if (event.touches.length !== 1 || !media.matches) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(ignoreSelector)) return;
      // A sheet or dialog is open over the page: its own gestures win.
      if (document.querySelector("[role=dialog][data-state=open]")) return;
      // The other push drawer is open: only its own swipe moves it.
      if (DRAWER_STATE_KEYS.some((key) => key !== stateKey && root.dataset[key] === "open")) return;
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
        dir = (root.dir === "rtl" ? -1 : 1) * (side === "end" ? -1 : 1);
        const dx = rawDx * dir;
        // Vertical, the wrong way for this state, or on a sideways scroller: not ours.
        if (
          Math.abs(rawDx) <= Math.abs(dy) * LOCK_RATIO ||
          (startOpen ? dx > 0 : dx < 0 || !openBySwipe) ||
          inHorizontalScroller(event.target instanceof Element ? event.target : null)
        ) {
          tracking = false;
          return;
        }
        dragging = true;
        width = drawerRef.current?.offsetWidth || 280;
        root.dataset[draggingKey] = "";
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
      delete root.dataset[draggingKey];
      root.style.removeProperty(progressVar);
    };
  }, [drawerRef, side, stateKey, draggingKey, progressVar, openBySwipe, ignoreSelector]);

  // The menu button, Escape, the X, a tap on the page and navigation all go
  // through the store; mirror it on <html> for the CSS.
  useEffect(() => {
    document.documentElement.dataset[stateKey] = open ? "open" : "closed";
  }, [open, stateKey]);
  useEffect(
    () => () => {
      delete document.documentElement.dataset[stateKey];
    },
    [stateKey],
  );
}
