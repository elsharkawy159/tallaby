/**
 * What a code section may ask for without a script of its own (ROADMAP F-119b,
 * code-blocks design §3.3): `data-tl-action` buttons, in-page links between
 * code sections and the cart count. First-party and delegated; it acts only
 * inside `.code-node`, on the attributes the cleaner checked
 * (`code/code-actions.ts`). The cart itself is the host's (`host.onProduct`).
 *
 * - **toggle**: shows or hides the target of its own code node. A panel is
 *   hidden only while a button outside it that opens it is on screen, so its
 *   content is readable without JavaScript, and a phone menu's panel stays
 *   as designed on a desktop, where its burger button isn't drawn.
 * - **`<a href="#x">`**: ids of code are prefixed per node, so the browser
 *   can't find them: scrolls to `id="x"` of the link's own node, else of any.
 * - **cart count**: the host's count as text, hidden at 0.
 * - **wishlist**: `aria-pressed` says whether the product is in the shopper's wishlist (the host knows).
 *
 * Content that mounts later (client navigation) is picked up by
 * `watchMounts`. All state is on the elements, so nothing is kept for nodes
 * that left the page.
 */
import {
  CODE_ACTION_ATTR,
  CODE_CART_COUNT_ATTR,
  CODE_COLLAPSIBLE_ATTR,
  CODE_OPEN_ATTR,
  CODE_PRODUCT_ATTR,
  CODE_TARGET_ATTR,
  codeElementId,
  isCodeAction,
  isCodeProductId,
  type CodeProductAction,
} from "../code/code-actions";
import { watchMounts } from "./watch-mounts.client";

const NODE = ".code-node";
const TOGGLE = `${NODE} [${CODE_ACTION_ATTR}="toggle"][${CODE_TARGET_ATTR}]`;

export type CodeActionsHost = {
  /** Adds the product, buys it now, or adds it to (or takes it out of) the wishlist; the button stays busy until it settles. Shows its own errors. */
  onProduct: (action: CodeProductAction, productId: string) => Promise<unknown>;
  /** Whether the product is in the shopper's wishlist, read on every `refresh`, only for `wishlist` buttons on the page. */
  isWished?: (productId: string) => boolean;
  /** Items in the cart, read on every `refresh`. */
  cartCount: () => number;
};

type InlineDisplay = { value: string; priority: string };
/** The author's own inline `display` of an element this file shows or hides. */
const inlineDisplay = new WeakMap<HTMLElement, InlineDisplay>();

function setDisplay(el: HTMLElement, value: string | null): void {
  if (!inlineDisplay.has(el)) inlineDisplay.set(el, { value: el.style.getPropertyValue("display"), priority: el.style.getPropertyPriority("display") });
  const own = inlineDisplay.get(el)!;
  if (value) el.style.setProperty("display", value, "important");
  else if (own.value) el.style.setProperty("display", own.value, own.priority);
  else el.style.removeProperty("display");
}

/** `99+` over 99, as the store's cart badge. */
export const cartCountText = (count: number): string => (count > 99 ? "99+" : String(count));

/** A `<button>`, `<summary>` or link that the keyboard already reaches and clicks. */
const isNativeControl = (el: Element) => el.matches("button,summary,a[href]");

/** Text inside a quoted CSS string. A bare control character (the line break of a link's `#a%0Ab`) would end it, and the query would throw. */
const cssString = (text: string) => text.replace(/["\\\u0000-\u001f\u007f]/g, (ch) => `\\${ch.charCodeAt(0).toString(16)} `);
const byId = (root: ParentNode, id: string) => root.querySelector<HTMLElement>(`[id="${cssString(id)}"]`);

/** The panel a toggle button opens: the target id inside its own code node (a product card repeats its ids). */
function panelOf(trigger: Element): HTMLElement | null {
  const id = trigger.getAttribute(CODE_TARGET_ATTR);
  const node = trigger.closest(NODE);
  return id && node ? byId(node, id) : null;
}

/** The element `#id` means for a link in `node`: that id in the link's own code node, else in the first that has it. */
export function findCodeAnchor(document: Document, node: Element, id: string): HTMLElement | null {
  for (const candidate of [node, ...document.querySelectorAll(`${NODE}[data-node-id]`)]) {
    const nodeId = candidate.getAttribute("data-node-id");
    const found = nodeId ? byId(candidate, codeElementId(nodeId, id)) : null;
    if (found) return found;
  }
  return null;
}

/** Starts the behaviour on `document`. `refresh` writes the cart count and the wishlist state again; `stop` cleans up. */
export function startCodeActions(document: Document, host: CodeActionsHost): { refresh: () => void; stop: () => void } {
  const window = document.defaultView;
  if (!window) return { refresh: () => {}, stop: () => {} };

  const isShown = (el: Element): boolean => {
    if (typeof el.checkVisibility === "function") return el.checkVisibility();
    for (let at: Element | null = el; at; at = at.parentElement) if (window.getComputedStyle(at).display === "none") return false;
    return true;
  };

  // --- Toggle ----------------------------------------------------------------

  const isManaged = (panel: Element) => panel.hasAttribute(CODE_COLLAPSIBLE_ATTR);
  const isOpen = (panel: Element) => (isManaged(panel) ? panel.hasAttribute(CODE_OPEN_ATTR) : isShown(panel));

  const triggersOf = (panel: HTMLElement) =>
    Array.from(panel.closest(NODE)?.querySelectorAll<HTMLElement>(`[${CODE_ACTION_ATTR}="toggle"]`) ?? []).filter((t) => t.getAttribute(CODE_TARGET_ATTR) === panel.id);

  const expand = (panel: HTMLElement, open: boolean) => {
    for (const trigger of triggersOf(panel)) {
      trigger.setAttribute("aria-expanded", String(open));
      if (!trigger.hasAttribute("aria-controls")) trigger.setAttribute("aria-controls", panel.id);
    }
  };

  const setOpen = (panel: HTMLElement, open: boolean) => {
    panel.setAttribute(CODE_COLLAPSIBLE_ATTR, "");
    panel.toggleAttribute(CODE_OPEN_ATTR, open);
    setDisplay(panel, open ? null : "none");
    // Hidden by the author's own CSS too (a `.hidden` class, `display:none`): opening shows it.
    if (open && window.getComputedStyle(panel).display === "none") setDisplay(panel, "block");
    expand(panel, open);
  };

  /** Back to the author's own CSS. */
  const release = (panel: HTMLElement) => {
    panel.removeAttribute(CODE_COLLAPSIBLE_ATTR);
    panel.removeAttribute(CODE_OPEN_ATTR);
    setDisplay(panel, null);
  };

  const syncPanels = () => {
    const panels = new Set<HTMLElement>();
    for (const trigger of document.querySelectorAll(TOGGLE)) {
      const panel = panelOf(trigger);
      if (panel) panels.add(panel);
    }
    for (const panel of panels) {
      const shown = triggersOf(panel).filter(isShown);
      if (isManaged(panel) && panel.hasAttribute(CODE_OPEN_ATTR)) {
        if (!shown.length) release(panel);
      } else if (shown.some((trigger) => !panel.contains(trigger))) {
        if (!isManaged(panel)) setOpen(panel, false);
      } else if (isManaged(panel)) {
        release(panel);
      }
    }
  };

  const toggle = (panel: HTMLElement) => {
    setOpen(panel, !isOpen(panel));
    // A panel inside this one has its button on screen only now.
    syncPanels();
  };

  // --- Cart count and controls ------------------------------------------------

  const refresh = () => {
    const count = Math.max(0, host.cartCount());
    const text = cartCountText(count);
    for (const el of document.querySelectorAll<HTMLElement>(`${NODE} [${CODE_CART_COUNT_ATTR}]`)) {
      if (count > 0 && el.textContent !== text) el.textContent = text;
      setDisplay(el, count > 0 ? null : "none");
    }
    for (const el of document.querySelectorAll(`${NODE} [${CODE_ACTION_ATTR}="wishlist"]`)) {
      const productId = el.getAttribute(CODE_PRODUCT_ATTR);
      if (isCodeProductId(productId)) el.setAttribute("aria-pressed", String(host.isWished?.(productId) === true));
    }
  };

  const scan = () => {
    // A <div> or <span> with an action works from the keyboard like a button.
    for (const el of document.querySelectorAll(`${NODE} [${CODE_ACTION_ATTR}]`)) {
      if (isNativeControl(el)) continue;
      if (!el.hasAttribute("role")) el.setAttribute("role", "button");
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
    }
    syncPanels();
    refresh();
  };

  // --- Links to an id ----------------------------------------------------------

  const goTo = (target: HTMLElement, link: Element) => {
    // A link in an open menu closes the menu; a target in a closed panel opens it.
    for (const panel of document.querySelectorAll<HTMLElement>(`${NODE} [${CODE_OPEN_ATTR}]`)) {
      if (panel.contains(link) && !panel.contains(target)) setOpen(panel, false);
    }
    for (let at: HTMLElement | null = target; at && !at.matches(NODE); at = at.parentElement) {
      if (isManaged(at) && !isOpen(at)) setOpen(at, true);
      if (at !== target && at instanceof window.HTMLDetailsElement) at.open = true;
    }
    syncPanels();
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
    // The keyboard goes on from there, as after a real in-page link.
    if (!target.matches("a[href],button,summary") && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  };

  // --- Events -------------------------------------------------------------------

  const busy = new WeakSet<Element>();
  const runProduct = async (el: Element, action: CodeProductAction, productId: string) => {
    if (busy.has(el)) return;
    busy.add(el);
    el.setAttribute("aria-busy", "true");
    try {
      await host.onProduct(action, productId);
    } catch {
      // The host shows its own errors; the button must never stay busy.
    } finally {
      busy.delete(el);
      el.removeAttribute("aria-busy");
    }
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const from = event.target instanceof window.Element ? event.target : null;
    const node = from?.closest(NODE);
    if (!from || !node) return;

    const el = from.closest(`[${CODE_ACTION_ATTR}]`);
    if (el && node.contains(el)) {
      const action = el.getAttribute(CODE_ACTION_ATTR);
      if (action === "toggle") {
        const panel = panelOf(el);
        if (panel) {
          event.preventDefault();
          toggle(panel);
          return;
        }
      } else if (isCodeAction(action) && action !== "toggle") {
        const productId = el.getAttribute(CODE_PRODUCT_ATTR);
        if (isCodeProductId(productId)) {
          event.preventDefault();
          void runProduct(el, action, productId);
          return;
        }
      }
      // Nothing to act on: a link still goes where it says.
    }

    const link = from.closest('a[href^="#"]');
    if (!link || !node.contains(link)) return;
    let id = link.getAttribute("href")!.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Not encoded: as written.
    }
    const target = id ? findCodeAnchor(document, node, id) : null;
    if (!target) return;
    event.preventDefault();
    goTo(target, link);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === "Escape") {
      const open = Array.from(document.querySelectorAll<HTMLElement>(`${NODE} [${CODE_COLLAPSIBLE_ATTR}][${CODE_OPEN_ATTR}]`));
      const focused = document.activeElement;
      // The innermost open panel around the focus, else the last one on the page.
      const panel = open.filter((p) => p.contains(focused)).pop() ?? open.pop();
      if (!panel) return;
      const hadFocus = panel.contains(focused);
      setOpen(panel, false);
      syncPanels();
      if (hadFocus) triggersOf(panel).find((trigger) => !panel.contains(trigger) && isShown(trigger))?.focus();
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    const el = event.target instanceof window.HTMLElement ? event.target : null;
    if (!el?.hasAttribute(CODE_ACTION_ATTR) || !el.closest(NODE) || isNativeControl(el)) return;
    event.preventDefault();
    if (!event.repeat) el.click();
  };

  let frame = 0;
  const onResize = () => {
    frame ||= window.requestAnimationFrame(() => {
      frame = 0;
      syncPanels();
    });
  };

  // On the window, capturing: before the links' own handlers and the cart sheet's, which leave a handled click alone.
  window.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", onResize);
  const stopWatching = watchMounts(document, scan);
  return {
    refresh,
    stop: () => {
      stopWatching();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    },
  };
}
