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
export const CODE_ACTIONS = ["add-to-cart", "buy-now", "toggle"] as const;
export type CodeAction = (typeof CODE_ACTIONS)[number];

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
