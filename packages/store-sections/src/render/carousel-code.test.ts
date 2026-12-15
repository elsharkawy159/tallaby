// @vitest-environment jsdom
/**
 * The carousel contract on a code section (F-146f): the kit's hero
 * slideshow, rendered and cleaned as a store would serve it, is run by the
 * storefront's carousel runtime with no script of its own. If the cleaner or
 * the runtime stops honouring a `data-carousel*` name, this fails.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawCode, storeContext } from "../code/from-tree/store.test-lib";
import { kitSections } from "../templates/kit/compose";
import { heroSlideshow } from "../templates/kit/sections/hero-slideshow";
import { startCarousels } from "./carousel-runtime.client";

const slides = Array.from({ length: 3 }, (_, i) => ({
  type: "slide",
  settings: { image: "https://cdn.example.com/a.jpg", image_alt: `Photo ${i + 1}`, heading: `Slide ${i + 1}`, button: "Shop", link: "/products" },
}));

let stop: (() => void) | undefined;
beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia;
  window.requestAnimationFrame = () => 1;
  window.cancelAnimationFrame = () => {};
  HTMLElement.prototype.scrollTo = vi.fn() as unknown as HTMLElement["scrollTo"];
});
afterEach(() => {
  stop?.();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("a code section's slideshow under the carousel runtime", () => {
  it("is picked up, shows its controls, moves on a click and pauses", () => {
    const node = kitSections("t")("show", heroSlideshow(), { interval: 5 }, slides).componentTree![0]!.children[0]!;
    document.body.innerHTML = drawCode(node.props as never, storeContext("en", "bare")).html;
    stop = startCarousels(document);

    const root = document.querySelector<HTMLElement>("[data-carousel]")!;
    expect(root).not.toBeNull();
    expect(root.hasAttribute("data-carousel-ready")).toBe(true);
    const items = Array.from(root.querySelector(":scope > [data-carousel-track]")!.children);
    expect(items).toHaveLength(3);
    expect(items.map((slide) => slide.hasAttribute("inert"))).toEqual([false, true, true]);

    const dot = (i: number) => root.querySelector<HTMLElement>(`[data-carousel-dot="${i}"]`)!;
    root.querySelector<HTMLElement>('[data-carousel-go="1"]')!.click();
    expect(dot(1).getAttribute("aria-current")).toBe("true");
    expect(dot(0).getAttribute("aria-current")).toBe("false");
    dot(2).click();
    expect(dot(2).getAttribute("aria-current")).toBe("true");

    const play = root.querySelector<HTMLElement>("[data-carousel-play]")!;
    play.click();
    expect(play.getAttribute("aria-pressed")).toBe("true");
  });
});
