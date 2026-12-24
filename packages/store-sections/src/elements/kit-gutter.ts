import type { SectionInstance } from "../config/schema";
import { walkNodes } from "./data";

/** The kit's side padding, as `.wrap` and every kit section's own CSS write it (`templates/kit/styles/base.ts`). */
const KIT_GUTTER = /padding-inline:\s*clamp\(20px,\s*4vw,\s*64px\)/;

/**
 * Whether a page has Liquid kit sections, so its tree sections (the category
 * and "all products" rows) take the kit's side padding and every heading and
 * row on the page starts on the same line (`RenderContext.kitGutter`).
 */
export function usesKitGutter(sections: readonly SectionInstance[]): boolean {
  let found = false;
  for (const section of sections) {
    walkNodes(section.componentTree, (node) => {
      if (node.type === "code" && typeof node.props.css === "string" && KIT_GUTTER.test(node.props.css)) found = true;
    });
  }
  return found;
}
