/**
 * Finding and replacing nodes in a header's or footer's element tree, shared by
 * what `drawChrome` draws (`header.ts`) and the seller's settings
 * (`chrome-draw.ts`). Pure; inputs are never changed.
 */
import type { ComponentNode } from "./schema";

export type Node = ComponentNode;
export type Match = (node: Node) => boolean;

export const TEXT_TYPES: ReadonlySet<string> = new Set(["text", "heading", "paragraph", "span"]);

export const hasRole =
  (role: string): Match =>
  (node) =>
    node.props.role === role;
export const isCart: Match = (node) => node.props.role === "cart" || node.props.href === "/cart";

export function contains(nodes: readonly Node[], match: Match): boolean {
  return nodes.some((node) => match(node) || contains(node.children, match));
}

/** Replaces the first node matching `match` (depth first); null when none matches. */
export function replaceFirst(nodes: Node[], match: Match, replace: (node: Node) => Node): Node[] | null {
  for (const [i, node] of nodes.entries()) {
    if (match(node)) return nodes.map((n, j) => (j === i ? replace(node) : n));
    const children = replaceFirst(node.children, match, replace);
    if (children) return nodes.map((n, j) => (j === i ? { ...node, children } : n));
  }
  return null;
}

/** Inserts `added` next to the first node matching `match` (before or after it); null when none matches. */
export function insertBeside(nodes: Node[], match: Match, added: Node, after: boolean): Node[] | null {
  const index = nodes.findIndex(match);
  if (index >= 0) {
    const at = after ? index + 1 : index;
    return [...nodes.slice(0, at), added, ...nodes.slice(at)];
  }
  for (const [i, node] of nodes.entries()) {
    const children = insertBeside(node.children, match, added, after);
    if (children) return nodes.map((n, j) => (j === i ? { ...node, children } : n));
  }
  return null;
}

/** The path (ancestors, outermost first) to the first node matching `match`. */
export function pathTo(nodes: readonly Node[], match: Match, trail: Node[] = []): Node[] | null {
  for (const node of nodes) {
    if (match(node)) return [...trail, node];
    const found = pathTo(node.children, match, [...trail, node]);
    if (found) return found;
  }
  return null;
}

export function withoutNodes(nodes: Node[], match: Match): Node[] {
  return nodes.filter((node) => !match(node)).map((node) => ({ ...node, children: withoutNodes(node.children, match) }));
}

export function findFirst(nodes: readonly Node[], match: Match): Node | null {
  for (const node of nodes) {
    if (match(node)) return node;
    const found = findFirst(node.children, match);
    if (found) return found;
  }
  return null;
}

/** Every node rewritten, parents before their children; a node that comes back the same keeps its subtree walk. */
export function mapNodes(nodes: readonly Node[], map: (node: Node) => Node): Node[] {
  return nodes.map((node) => {
    const next = map(node);
    return { ...next, children: mapNodes(next.children, map) };
  });
}

export function iconsIn(node: Node): string[] {
  const own = node.type === "icon" && typeof node.props.name === "string" ? [node.props.name] : [];
  return [...own, ...node.children.flatMap(iconsIn)];
}
export const hasText = (node: Node): boolean => node.children.some((child) => TEXT_TYPES.has(child.type) || hasText(child));
export const isLink: Match = (node) => node.type === "linkBlock";
/** A link that is one icon: the search, wishlist or account button of a header. */
const isIconLink = (node: Node, icon: string) => isLink(node) && !hasText(node) && iconsIn(node).join() === icon;
/** A search box drawn wide (an icon and a placeholder), not a search icon. */
export const isWideSearch: Match = (node) => isLink(node) && iconsIn(node).includes("search") && hasText(node);
export const isSearchIcon: Match = (node) => isIconLink(node, "search");
export const isWishlist: Match = (node) => isIconLink(node, "heart");
export const isAccount: Match = (node) => node.type === "accountLink" || isIconLink(node, "user");

export const MENU_LINK_TYPES: ReadonlySet<string> = new Set(["linkBlock", "textLink", "navItem"]);
