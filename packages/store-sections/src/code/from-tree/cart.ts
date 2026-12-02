/** The count on a header's cart link (ROADMAP F-121): the storefront's `store-cart-badge.client.tsx`, written by the code runtime. */
import type { ComponentNode } from "../../config/schema";
import { str, type DrawContext } from "./types";

const holdsIcon = (node: ComponentNode): boolean => node.type === "icon" || node.children.some(holdsIcon);

/** The renderer's `isCartLink`: to the cart page, with an icon. A footer's "Cart" text link has no count. */
export const isCartLink = (node: ComponentNode): boolean => (node.props.role === "cart" || /^\/cart\/?$/.test(str(node.props.href))) && node.children.some(holdsIcon);

/** Empty, so not drawn, until there is something in the cart (`code-actions.client.ts` writes the number). */
export function cartCount(d: Pick<DrawContext, "helper">): string {
  const name = d.helper("cart-count", {
    position: "absolute", "z-index": "10", top: "-4px", "inset-inline-end": "-4px", display: "inline-grid", "place-items": "center", height: "20px", "min-width": "20px", "padding-inline": "4px",
    "border-radius": "999px", background: "var(--sf-brand)", "box-shadow": "0 0 0 2px var(--sf-paper, #fff)", color: "var(--sf-brand-ink, #fff)",
    "font-size": "11px", "font-weight": "700", "line-height": "1", "font-variant-numeric": "tabular-nums", "pointer-events": "none",
  });
  d.helper("cart-count", { display: "none" }, ":empty");
  return `<span class="${name}" data-tl-cart-count></span>`;
}
