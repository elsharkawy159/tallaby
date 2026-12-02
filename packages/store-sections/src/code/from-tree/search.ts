/**
 * A search box or button (ROADMAP F-121): the link to the shop page with a
 * search icon that the renderer turns into the store's working search. In
 * code it is the store element `search`, in the link's own box.
 */
import type { ComponentNode } from "../../config/schema";
import { searchLinkParts } from "../../elements/render";
import { str, textOf, type BaseCss, type DrawContext } from "./types";

const partsOf = (node: ComponentNode) => searchLinkParts(node, str(node.props.href));

export const isSearchLink = (node: ComponentNode): boolean => node.type === "linkBlock" && partsOf(node) !== null;

export const SEARCH_BASE: BaseCss = { css: { position: "relative", display: "block", "min-width": "0" } };

/** The renderer's own look of the icon, which the store element draws inside itself. */
const ICON: BaseCss = { css: {} };

/** `, reveal: 'fade-up'` when the node enters on scroll. */
export const revealArg = (d: Pick<DrawContext, "motion">): string => {
  const reveal = /data-reveal="([a-z-]+)"/.exec(d.motion)?.[1];
  return reveal ? `, reveal: '${reveal}'` : "";
};

export function drawSearch(node: ComponentNode, d: DrawContext): string {
  const { icon, text, iconFirst } = partsOf(node)!;
  d.classOf(icon, ICON, `${d.name} [data-node-type="icon"]`);
  const { id, label } = d.fieldBase();
  const args = text ? `placeholder: ${d.addFieldOf(text, id, { type: "text", label }, textOf(text, "text", d.options.defaultLocale))}, ${iconFirst ? "" : "icon: 'end', "}` : "";
  return `${d.pad}{% store_element 'search', ${args}class: '${d.name}'${revealArg(d)} %}`;
}
