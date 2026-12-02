/** The renderer's icons as inline SVG (ROADMAP F-121). `from-tree.test.tsx` compares every one with the renderer's. */
import { ICON_SHAPES } from "../import/icons.generated";
import type { DrawContext } from "./types";

/** The renderer's icon names that lucide spells differently. */
const ICON_NAMES: Record<string, string> = {
  shield: "shield-check", arrow: "arrow-left", chat: "message-circle", rotate: "rotate-ccw",
};

/**
 * The renderer's icons the page importer has no use for (lucide, ISC). Not in
 * `icons.generated.ts`: a name there changes how imported pages are drawn.
 */
const OWN_SHAPES: Record<string, string> = {
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
  "chevrons-left-right": '<path d="m9 7-5 5 5 5"/><path d="m15 7 5 5-5 5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  instagram: '<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
  facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  youtube: '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
};

/** The shapes inside an icon's `<svg>`; undefined for one we don't have. The renderer draws a star for a node with no name. */
export function iconShapes(name: string): string | undefined {
  const own = name || "star";
  return (OWN_SHAPES[own] ?? ICON_SHAPES[ICON_NAMES[own] ?? own])?.replace(/><\/(?:path|circle|rect|line|polyline|polygon|ellipse)>/g, "/>");
}

/** An icon as inline SVG, sized by its text; `look`: the class that sizes it instead (null: the box around it does). */
export function iconSvg(name: string, d: Pick<DrawContext, "helper">, look?: string | null): string {
  const classes = look === undefined ? [d.helper("svg", { width: "1em", height: "1em" })] : look === null ? [] : [look];
  // The arrow points forward: left in Arabic, right in English.
  if (name === "arrow") classes.push(d.helper("svg--arrow", { scale: "-1 1" }, ":dir(ltr)"));
  // Rating stars are filled, like the renderer's.
  return `<svg${classes.length ? ` class="${classes.join(" ")}"` : ""} viewBox="0 0 24 24" fill="${name === "star" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconShapes(name)}</svg>`;
}
