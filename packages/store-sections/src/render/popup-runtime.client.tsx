"use client";

/**
 * The storefront's popup runtime (F-146f): opens a code section's box marked
 * with the popup contract (`CODE_POPUP_ATTRS` in `code/code-actions.ts`) over
 * the page, so a Liquid section gets a popup with no script of its own
 * (`CLAUDE.md` rule 9). Mount it once, on store pages only (never on
 * checkout, orders or account pages, and never in the editor canvas, which
 * draws a popup section in the page so it can be edited).
 *
 * - `POPUP_CSS` (rendered with the runtime, so it is in the server HTML):
 *   until it opens, a popup draws nothing and its section has no box of its
 *   own; open, it is a dialog in the middle (a bottom sheet on a phone) over
 *   a dimmed page, or a small card in the bottom corner (`corner`).
 * - It opens in the top layer (`popover="manual"`, set here, never by code),
 *   so no transform or overflow of the page can clip it; without popover
 *   support it is a fixed box with a shadow backdrop.
 * - Triggers: `enter` (soon after the page shows), `timer` (after the delay)
 *   and `exit` (the mouse leaves through the top of the window; on a touch
 *   screen, after the delay, at least 10 s).
 * - Accessible: `role="dialog"`, labelled by its heading; the centre dialog is
 *   modal (`aria-modal`, focus moves to it and stays in it, the page doesn't
 *   scroll, and focus returns where it was); Esc, the close buttons
 *   (`data-tl-popup-close`), a tap on the dimmed page or a link inside close
 *   it. Motion only without `prefers-reduced-motion`.
 * - At most one popup per page view, and none while another dialog is open.
 *   Shown once per visit, or once per visitor (`data-tl-popup-once`), kept in
 *   the browser's storage per store and section; when storage is blocked it
 *   shows once per page view.
 */
import { useEffect } from "react";
import { watchMounts } from "./watch-mounts.client";
import { CODE_POPUP_ATTR, CODE_POPUP_OPEN_ATTR, CODE_POPUP_TRIGGERS, type CodePopupTrigger } from "../code/code-actions";

const OPEN = CODE_POPUP_OPEN_ATTR;
const POPUP = `[${CODE_POPUP_ATTR}]`;
const SHOWN = `${POPUP}[${OPEN}]`;
const CENTER = `${SHOWN}:not([data-tl-popup-place=corner])`;
const CORNER = `${SHOWN}[data-tl-popup-place=corner]`;
const DIM = "rgb(10 8 6 / 0.55)";

/** The storefront's popup styles: hidden until opened; the section of a popup has no box of its own. */
export const POPUP_CSS = [
  `[data-section-id]:has(${POPUP}),[data-section-id]:has(${POPUP}) :has(${POPUP}){display:contents!important}`,
  `${POPUP}:not([${OPEN}]){display:none!important}`,
  `${SHOWN}{position:fixed!important;z-index:2147483000;inset:0!important;margin:auto!important;inline-size:min(var(--tl-popup-w,34rem),calc(100% - 32px))!important;block-size:fit-content;max-block-size:calc(100dvh - 32px);overflow:auto;overscroll-behavior:contain;border:0}`,
  `${SHOWN}::backdrop{background:${DIM}}`,
  `${CORNER}{inset:auto!important;inset-block-end:16px!important;inset-inline-end:16px!important;margin:0!important;inline-size:min(var(--tl-popup-w,22rem),calc(100% - 32px))!important}`,
  `${CORNER}::backdrop{background:transparent}`,
  `@media (max-width:640px){${CENTER}{inset-inline:0!important;inset-block:auto 0!important;margin:0!important;inline-size:100%!important;max-block-size:88dvh;border-end-start-radius:0!important;border-end-end-radius:0!important}}`,
  `@supports not selector(:popover-open){${CENTER}{box-shadow:0 0 0 100vmax ${DIM}}}`,
  `@keyframes tl-popup-in{from{opacity:0;transform:translateY(14px) scale(.98)}}`,
  `@keyframes tl-popup-up{from{transform:translateY(100%)}}`,
  `@keyframes tl-popup-dim{from{opacity:0}}`,
  `@media (prefers-reduced-motion:no-preference){${SHOWN}{animation:tl-popup-in .3s cubic-bezier(.2,.7,.2,1) both}${SHOWN}::backdrop{animation:tl-popup-dim .3s ease both}}`,
  `@media (prefers-reduced-motion:no-preference) and (max-width:640px){${CENTER}{animation:tl-popup-up .34s cubic-bezier(.2,.7,.2,1) both}}`,
].join("\n");

/** Checkout pages never get a popup, whatever the page holds. */
const CHECKOUT_PATH = /(?:^|\/)checkout(?:\/|$)/;
const ENTER_MS = 1200;
const MAX_DELAY_S = 300;
const TOUCH_EXIT_MIN_S = 10;
const RETRY_MS = 2000;
const RETRIES = 15;
const FOCUSABLE = 'a[href]:not([tabindex="-1"]),button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
/** Another dialog of the page (the menu sheet, the cart, the coupon pop-up, a popup). */
const BUSY = `dialog[open],${SHOWN},[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]`;

export type PopupOptions = {
  /** Which store the memory belongs to (default: the page's host). */
  storeKey?: string;
};

export function PopupRuntime({ storeKey, doc }: PopupOptions & { doc?: Document | null } = {}) {
  useEffect(() => startPopups(doc ?? globalThis.document, { storeKey }), [doc, storeKey]);
  // Plain text: the CSS has no `<`, `&` or quote, so nothing in it is escaped.
  return <style data-tl-popups>{POPUP_CSS}</style>;
}

const triggerOf = (el: HTMLElement): CodePopupTrigger | null => {
  const value = el.getAttribute(CODE_POPUP_ATTR) ?? "";
  return (CODE_POPUP_TRIGGERS as readonly string[]).includes(value) ? (value as CodePopupTrigger) : null;
};

/** Starts popup behaviour for `document`; returns its clean-up. */
export function startPopups(document: Document, options: PopupOptions = {}): () => void {
  const window = document.defaultView;
  if (!window || CHECKOUT_PATH.test(window.location.pathname)) return () => {};
  const store = options.storeKey || window.location.host || "store";
  const hover = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;
  const armed = new WeakSet<HTMLElement>();
  const exits: HTMLElement[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let shownThisPage = false;
  let current: { el: HTMLElement; modal: boolean; back: Element | null } | null = null;
  let headings = 0;

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  /** Per store and section: the section's id and the popup's place among the section's popups. */
  const keyOf = (el: HTMLElement): string => {
    const section = el.closest<HTMLElement>("[data-section-id]") ?? el.closest<HTMLElement>("[data-node-id]");
    const id = section?.getAttribute("data-section-id") ?? section?.getAttribute("data-node-id") ?? "page";
    const index = section ? Array.from(section.querySelectorAll(POPUP)).indexOf(el) : 0;
    return `tl-popup:${store}:${id}:${index}`;
  };
  const storageOf = (el: HTMLElement): Storage | null => {
    try {
      return el.getAttribute("data-tl-popup-once") === "visitor" ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  };
  const seen = (el: HTMLElement): boolean => {
    try {
      return storageOf(el)?.getItem(keyOf(el)) === "1";
    } catch {
      return false;
    }
  };
  const remember = (el: HTMLElement) => {
    try {
      storageOf(el)?.setItem(keyOf(el), "1");
    } catch {
      // Storage blocked: once per page view only.
    }
  };

  /** A section hidden on this device (its Hidden setting) never opens its popup. */
  const hiddenHere = (el: HTMLElement): boolean => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      if (window.getComputedStyle(node).display === "none") return true;
    }
    return false;
  };

  const focusables = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((item) => !item.closest("[inert]"));

  const lockScroll = (on: boolean) => document.documentElement.style.setProperty("overflow", on ? "hidden" : "");

  const label = (el: HTMLElement) => {
    if (el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby")) return;
    const heading = el.querySelector<HTMLElement>("h1,h2,h3,h4");
    if (!heading) return;
    if (!heading.id) heading.id = `tl-popup-title-${++headings}`;
    el.setAttribute("aria-labelledby", heading.id);
  };

  const open = (el: HTMLElement) => {
    shownThisPage = true;
    remember(el);
    const modal = el.getAttribute("data-tl-popup-place") !== "corner";
    current = { el, modal, back: document.activeElement };
    el.setAttribute("role", "dialog");
    if (modal) el.setAttribute("aria-modal", "true");
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    label(el);
    el.setAttribute(OPEN, "");
    if (typeof el.showPopover === "function") {
      try {
        el.setAttribute("popover", "manual");
        el.showPopover();
      } catch {
        el.removeAttribute("popover");
      }
    }
    if (modal) {
      lockScroll(true);
      el.focus({ preventScroll: true });
    }
  };

  const close = () => {
    if (!current) return;
    const { el, modal, back } = current;
    current = null;
    if (el.hasAttribute("popover")) {
      try {
        el.hidePopover();
      } catch {
        // Already closed.
      }
      el.removeAttribute("popover");
    }
    el.removeAttribute(OPEN);
    if (modal) {
      lockScroll(false);
      if (back instanceof window.HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    }
  };

  const tryOpen = (el: HTMLElement, attempt = 0) => {
    if (shownThisPage || !el.isConnected || seen(el) || hiddenHere(el)) return;
    if (document.querySelector(BUSY)) {
      if (attempt < RETRIES) later(() => tryOpen(el, attempt + 1), RETRY_MS);
      return;
    }
    open(el);
  };

  const arm = (el: HTMLElement) => {
    armed.add(el);
    const trigger = triggerOf(el);
    if (!trigger || seen(el)) return;
    const delay = Math.min(MAX_DELAY_S, Number.parseInt(el.getAttribute("data-tl-popup-delay") ?? "0", 10) || 0);
    if (trigger === "exit" && hover) exits.push(el);
    else if (trigger === "exit") later(() => tryOpen(el), Math.max(delay, TOUCH_EXIT_MIN_S) * 1000);
    else if (trigger === "timer") later(() => tryOpen(el), delay * 1000);
    else later(() => tryOpen(el), ENTER_MS);
  };

  const scan = () => {
    for (const el of document.querySelectorAll<HTMLElement>(POPUP)) if (!armed.has(el)) arm(el);
  };

  const onLeave = (event: MouseEvent) => {
    if (event.relatedTarget || event.clientY > 0) return;
    const next = exits.find((el) => el.isConnected && !seen(el));
    if (next) tryOpen(next);
  };

  const onKey = (event: KeyboardEvent) => {
    if (!current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab" || !current.modal) return;
    const { el } = current;
    const items = focusables(el);
    if (!items.length) {
      event.preventDefault();
      el.focus({ preventScroll: true });
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (!el.contains(active)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && (active === first || active === el)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  // Focus that leaves a modal popup (a click on the page behind, a screen reader) comes back to it.
  const onFocus = (event: FocusEvent) => {
    if (current?.modal && event.target instanceof window.Node && !current.el.contains(event.target)) current.el.focus({ preventScroll: true });
  };

  const onClick = (event: MouseEvent) => {
    if (!current) return;
    const { el, modal } = current;
    const target = event.target as Element | null;
    if (!target) return;
    if (el.contains(target) && target !== el) {
      if (target.closest("[data-tl-popup-close]") || target.closest("a[href]")) close();
      return;
    }
    if (!modal) return;
    // The dimmed page: the backdrop belongs to the popup, so the click lands on it outside its box.
    if (target === el) {
      const box = el.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (outside) close();
      return;
    }
    event.preventDefault();
    close();
  };

  document.addEventListener("mouseout", onLeave);
  document.addEventListener("keydown", onKey);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("click", onClick, true);
  const unwatch = watchMounts(document, scan);
  return () => {
    unwatch();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    close();
    document.removeEventListener("mouseout", onLeave);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("click", onClick, true);
  };
}

