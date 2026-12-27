// @vitest-environment jsdom
/**
 * The popup contract on a code section (F-146f): the kit's popup, rendered
 * and cleaned as a store would serve it, is opened by the storefront's popup
 * runtime with no script of its own: after its delay, once per visit or per
 * visitor, closed by Esc, its buttons or a link, at most one per page view,
 * and never on a checkout page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawCode, storeContext } from "../code/from-tree/store.test-lib";
import { kitSections } from "../templates/kit/compose";
import { popup } from "../templates/kit/sections/popup";
import { POPUP_CSS, startPopups } from "./popup-runtime.client";

const BASE = { heading: "Welcome", line: "A line.", button: "Shop", link: "/products", dismiss: "No thanks" };

function mount(settings: Record<string, unknown>, section = "s1") {
  const node = kitSections("t")("x", popup(), { ...BASE, ...settings }).componentTree![0]!.children[0]!;
  const wrap = document.createElement("div");
  wrap.setAttribute("data-section-id", section);
  wrap.innerHTML = drawCode(node.props as never, storeContext("en", "bare")).html;
  document.body.append(wrap);
  return wrap.querySelector<HTMLElement>("[data-tl-popup]")!;
}

const isOpen = (el: HTMLElement) => el.hasAttribute("data-tl-popup-open");
let stop: (() => void) | undefined;

/** An in-memory Storage (this jsdom has none). */
const memory = (): Storage => {
  const map = new Map<string, string>();
  return { get length() { return map.size; }, clear: () => map.clear(), getItem: (k) => map.get(k) ?? null, key: (i) => [...map.keys()][i] ?? null, removeItem: (k) => void map.delete(k), setItem: (k, v) => void map.set(k, String(v)) };
};
Object.defineProperty(window, "localStorage", { value: memory(), configurable: true });
Object.defineProperty(window, "sessionStorage", { value: memory(), configurable: true });

beforeEach(() => {
  vi.useFakeTimers();
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia;
  window.requestAnimationFrame = () => 1;
  window.cancelAnimationFrame = () => {};
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.innerHTML = "";
  document.documentElement.style.removeProperty("overflow");
  vi.useRealTimers();
});

describe("a code section's popup under the popup runtime", () => {
  it("opens after its delay as a labelled modal dialog, and Esc closes it and returns focus", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const el = mount({ trigger: "timer", delay: 5 });
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(4900);
    expect(isOpen(el)).toBe(false);
    vi.advanceTimersByTime(200);
    expect(isOpen(el)).toBe(true);
    expect(el.getAttribute("role")).toBe("dialog");
    expect(el.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(el.getAttribute("aria-labelledby")!)?.textContent).toBe("Welcome");
    expect(document.activeElement).toBe(el);
    expect(document.documentElement.style.overflow).toBe("hidden");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("keeps Tab inside the open dialog", () => {
    const el = mount({ trigger: "enter" });
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(1500);
    const items = Array.from(el.querySelectorAll<HTMLElement>("a[href],button"));
    items[items.length - 1]!.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it("keeps Tab inside when the last link is one the keyboard skips", () => {
    const el = mount({ trigger: "enter" });
    const items = Array.from(el.querySelectorAll<HTMLElement>("a[href],button"));
    items[items.length - 1]!.insertAdjacentHTML("afterend", '<a id="photo" href="/products/x" tabindex="-1" aria-hidden="true"></a>');
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(1500);
    items[items.length - 1]!.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it("closes from its close buttons, and shows once per visit, or once per visitor across visits", () => {
    const el = mount({ trigger: "enter", once: "session" });
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(1500);
    expect(isOpen(el)).toBe(true);
    el.querySelector<HTMLElement>(".pu__dismiss")!.click();
    expect(isOpen(el)).toBe(false);
    stop();
    // The next page of the same visit: not again.
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(5000);
    expect(isOpen(el)).toBe(false);
    // Another store on the same host keeps its own memory.
    stop();
    stop = startPopups(document, { storeKey: "store-2" });
    vi.advanceTimersByTime(1500);
    expect(isOpen(el)).toBe(true);
    el.querySelector<HTMLElement>(".pu__x")!.click();
    expect(isOpen(el)).toBe(false);
    stop();

    document.body.innerHTML = "";
    const visitor = mount({ trigger: "enter", once: "visitor" }, "s2");
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(1500);
    expect(isOpen(visitor)).toBe(true);
    stop();
    window.sessionStorage.clear(); // a new visit
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(5000);
    expect(isOpen(visitor)).toBe(false);
  });

  it("opens on exit intent with a mouse, and at most one popup per page view", () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes("hover"), media: query })) as unknown as typeof window.matchMedia;
    const exit = mount({ trigger: "exit" }, "a");
    const timer = mount({ trigger: "timer", delay: 3 }, "b");
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(20_000);
    expect(isOpen(timer)).toBe(true);
    expect(isOpen(exit)).toBe(false);
    timer.querySelector<HTMLElement>(".pu__x")!.click();
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));
    expect(isOpen(exit)).toBe(false);
  });

  it("an exit popup opens when the mouse leaves through the top", () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes("hover"), media: query })) as unknown as typeof window.matchMedia;
    const exit = mount({ trigger: "exit" });
    stop = startPopups(document, { storeKey: "store-1" });
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: 200, relatedTarget: null, bubbles: true }));
    expect(isOpen(exit)).toBe(false);
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));
    expect(isOpen(exit)).toBe(true);
  });

  it("a corner card is not modal and leaves focus where it was", () => {
    const el = mount({ trigger: "enter", place: "corner" });
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(1500);
    expect(isOpen(el)).toBe(true);
    expect(el.hasAttribute("aria-modal")).toBe(false);
    expect(document.activeElement).not.toBe(el);
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("waits while another dialog is open", () => {
    const el = mount({ trigger: "enter" });
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(3000);
    expect(isOpen(el)).toBe(false);
    dialog.remove();
    vi.advanceTimersByTime(2100);
    expect(isOpen(el)).toBe(true);
  });

  it("never opens on a checkout page", () => {
    window.history.replaceState(null, "", "/en/checkout");
    const el = mount({ trigger: "enter" });
    stop = startPopups(document, { storeKey: "store-1" });
    vi.advanceTimersByTime(10_000);
    expect(isOpen(el)).toBe(false);
  });

  it("the storefront styles hide a popup until it opens and give its section no box", () => {
    expect(POPUP_CSS).toContain("[data-tl-popup]:not([data-tl-popup-open]){display:none!important}");
    expect(POPUP_CSS).toMatch(/\[data-section-id\]:has\(\[data-tl-popup\]\)[^{]*\{display:contents!important\}/);
    expect(POPUP_CSS).toContain("prefers-reduced-motion:no-preference");
    // Drawn as plain <style> text: nothing in it that React would escape.
    expect(POPUP_CSS).not.toMatch(/[<&"']/);
    expect(POPUP_CSS).not.toMatch(/(?<![\w-])(left|right):/);
  });
});
