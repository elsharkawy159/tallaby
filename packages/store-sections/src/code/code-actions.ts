/**
 * The attributes a code section uses to ask for behaviour it can't script
 * itself (ROADMAP F-119b, code-blocks design §3.1). The cleaner
 * (`sanitize-code.ts`) keeps only these four, with checked values; the
 * storefront's first-party runtime (`render/code-actions.client.ts`) acts on
 * them. Browser-safe: the cleaner, the runtime and the agent prompt all read
 * the names from here.
 */

export const CODE_ACTION_ATTR = "data-tl-action";
export const CODE_PRODUCT_ATTR = "data-tl-product";
export const CODE_TARGET_ATTR = "data-tl-target";
export const CODE_CART_COUNT_ATTR = "data-tl-cart-count";

/** Every `data-tl-*` attribute code may write; any other is removed. */
export const CODE_TL_ATTRS = [CODE_ACTION_ATTR, CODE_PRODUCT_ATTR, CODE_TARGET_ATTR, CODE_CART_COUNT_ATTR] as const;

/** Set by the runtime only (never by code): the panel of a `toggle` it manages, and that panel while open. */
export const CODE_COLLAPSIBLE_ATTR = "data-tl-collapsible";
export const CODE_OPEN_ATTR = "data-tl-open";

/** What `data-tl-action` can ask for. */
export const CODE_ACTIONS = ["add-to-cart", "buy-now", "wishlist", "toggle"] as const;
export type CodeAction = (typeof CODE_ACTIONS)[number];
/** The actions on a product (`data-tl-product`), which the host runs. */
export type CodeProductAction = Exclude<CodeAction, "toggle">;

/**
 * The renderer's mark of a list drawn as one sideways row, which code may write
 * too, with no value: the motion runtime then reveals its cards together
 * (`motion-runtime.client.tsx`). Every other `data-sf-*` stays reserved.
 */
export const CODE_RAIL_ATTR = "data-sf-rail";

/**
 * What of a slide moves when it plays (the photo settles, the copy rises),
 * named like the renderer's elements; `MOTION_CSS` does it, inside a
 * `data-carousel` only, with the store's animation setting.
 */
export const CODE_SLIDE_ATTR = "data-tl-slide";
export const CODE_SLIDE_PARTS = ["image", "heading", "paragraph", "text", "button"] as const;

/**
 * The carousel contract (F-146f): the attributes the storefront's carousel
 * runtime (`render/carousel-runtime.client.tsx`) reads, with the values a code
 * section may give them. A code section gets slides only through these (no
 * script, `CLAUDE.md` rule 9): the converter's `drawCarousel`
 * (`code/from-tree/interactive.ts`) and the kit's `hero-slideshow`
 * (`templates/kit/snippets/slides-parts.ts`) write them. None is in the
 * cleaner's reserved `data-*` names, so `sanitize-code.ts` keeps them as
 * written; `sanitize-code.test.ts` and `render/carousel-code.test.ts` pin
 * that, so a later cleaner change can't silently stop a code slideshow.
 *
 * - `data-carousel` (no value): the root; it also holds `data-interval` (ms
 *   per slide) and `data-autoplay` (`1` or `0`).
 * - `data-carousel-track` (no value): the root's direct child that scrolls;
 *   each of its children is one slide (`data-carousel-slide`, no value).
 * - `data-carousel-dot` (`0`, `1`, ...): jumps to that slide; the runtime sets
 *   its `aria-current` and its `--p` progress.
 * - `data-carousel-go` (`-1` or `1`): back or next.
 * - `data-carousel-play` (no value): pause and play (`aria-pressed`).
 * - `data-carousel-bar` (no value): the box of the controls.
 * The runtime sets `data-carousel-ready` on the root once it runs (code never
 * writes it): CSS shows the controls only then, so without it the slides are
 * swiped.
 */
export const CODE_CAROUSEL_ATTRS: Readonly<Record<string, RegExp>> = {
  "data-carousel": /^$/,
  "data-carousel-track": /^$/,
  "data-carousel-slide": /^$/,
  "data-carousel-bar": /^$/,
  "data-carousel-play": /^$/,
  "data-carousel-dot": /^(?:0|[1-9]\d?)$/,
  "data-carousel-go": /^-?1$/,
  "data-interval": /^[1-9]\d{2,4}$/,
  "data-autoplay": /^[01]$/,
};

export const isCodeCarouselAttr = (name: string, value: string): boolean => Object.hasOwn(CODE_CAROUSEL_ATTRS, name) && CODE_CAROUSEL_ATTRS[name]!.test(value);

/**
 * The marks of the renderer's own photo comparison, photo dots, counting
 * numbers and steps, with the only values code may give them (F-121): they let
 * the runtimes (`photo-tools.client.ts`, `count-up.client.ts`,
 * `scroll-engine.client.ts`) move a handle, open a note, count a number or show
 * a step inside the section. Any other `data-sf-*` or
 * `data-hs-*` stays reserved.
 */
const STEPS = ["0", "1", "2", "3", "4", "5", "6", "7"];
export const CODE_HANDLE_ATTR = "data-sf-ba-handle";
export const CODE_MARKS: Readonly<Record<string, readonly string[]>> = {
  "data-sf-ba": [""],
  "data-sf-ba-layer": ["before", "after"],
  "data-sf-ba-rail": [""],
  [CODE_HANDLE_ATTR]: [""],
  "data-sf-hotspot": ["text", "product"],
  "data-sf-hotspot-dot": [""],
  "data-sf-hotspot-pop": [""],
  "data-hs-static": [""],
  // Steps beside a photo, and the bar that follows them (`elements/scroll-plan.ts`).
  "data-sf-steps": ["2", "3", "4", "5", "6", "7", "8"],
  "data-sf-step-item": STEPS,
  "data-sf-step-media": STEPS,
  "data-sf-steps-media": [""],
  "data-sf-step-own": [""],
  "data-sf-scroll": ["progress"],
  "data-sf-axis": ["y"],
  "data-sf-track": [""],
  "data-sf-count": [""],
  "data-sf-count-live": [""],
};

export const isCodeMark = (name: string, value: string): boolean => Object.hasOwn(CODE_MARKS, name) && CODE_MARKS[name]!.includes(value);

const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function isCodeAction(value: string | null | undefined): value is CodeAction {
  return (CODE_ACTIONS as readonly string[]).includes(value ?? "");
}

export function isCodeProductId(value: string | null | undefined): value is string {
  return PRODUCT_ID.test(value ?? "");
}

/** The id an `id="x"` of a code section gets in the page (`sanitize-code.ts` prefixes it with its node). */
export function codeElementId(nodeId: string, id: string): string {
  return `c-${nodeId}-${id}`;
}
