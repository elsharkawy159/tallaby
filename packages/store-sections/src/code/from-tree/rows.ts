/**
 * Rows of like elements (ROADMAP F-121): a section with more texts and photos
 * than a schema holds fields for (`MAX_SECTION_SETTINGS`) gets its longest rows
 * as blocks, which the seller can also add to, order and remove. Smaller
 * sections keep one field per text, so this changes nothing for them.
 */
import type { ComponentNode } from "../../config/schema";
import { contactShown, contactTextOf, contactLink } from "./contact";
import { isSearchLink } from "./search";

const MIN_ROW = 4;
/** How many looks one row may have (a letter with brands, one without); more are not one row. */
export const MAX_LOOKS = 3;

const BOXES = new Set(["vFlex", "hFlex", "grid", "div"]);
/** Elements whose fields are only their own. */
const PLAIN = new Set([...BOXES, "card", "heading", "paragraph", "text", "badge", "blockQuote", "icon", "image", "divider", "spacer", "linkBlock", "textLink", "button"]);
const plain = (node: ComponentNode): boolean =>
  PLAIN.has(node.type) && !node.props.role && !node.props.bind && !node.props.countUp && !isSearchLink(node) && !contactShown(node) && !contactTextOf(node) && !contactLink(node) && node.children.every(plain);

const shape = (node: ComponentNode): string => `${node.type}(${node.children.map(shape).join()})`;
const size = (node: ComponentNode): number => 1 + node.children.reduce((sum, child) => sum + size(child), 0);

/** The boxes whose children are all alike, the ones that save the most fields first. */
export function likeRows(root: ComponentNode): ComponentNode[] {
  const found: ComponentNode[] = [];
  const visit = (node: ComponentNode) => {
    const { children } = node;
    if (BOXES.has(node.type) && children.length >= MIN_ROW && children.every(plain) && children.every((child) => shape(child) === shape(children[0]!))) found.push(node);
    else children.forEach(visit);
  };
  visit(root);
  return found.sort((a, b) => size(b) - size(a));
}
