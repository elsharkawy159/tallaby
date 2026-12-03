/**
 * What the public theme store filters by (themes.tallaby.com, spec
 * 2026-12-03-theme-store-design.md §1): a template's styles, its features and
 * the family of its main colour. Computed, never written by hand. Features are
 * read from `templateEssentials`, what "Use template" really puts in a store,
 * so a demo-only section never counts. No React here.
 */
import type { ComponentNode } from "../config/schema";
import { hexToOklch } from "../core/palette";
import { walkNodes } from "../elements/data";
import { templateEssentials } from "./essentials";
import type { TemplateStyle } from "./traits";
import type { TemplateDefinition } from "./types";

export const THEME_FEATURES = ["slider", "video", "movingBar", "headerCategories", "newsletter", "countdown", "shopTheLook"] as const;
export type ThemeFeature = (typeof THEME_FEATURES)[number];

export const THEME_COLORS = ["black", "brown", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];

export type ThemeFacts = { styles: readonly TemplateStyle[]; features: ThemeFeature[]; color: ThemeColor };

/** Where each feature's element sits: any of `types` in that part of the site. */
const FEATURE_NODES: Record<ThemeFeature, { part: "header" | "home" | "footer"; types: readonly string[] }> = {
  slider: { part: "home", types: ["carousel", "slide"] },
  video: { part: "home", types: ["video"] },
  movingBar: { part: "header", types: ["marquee"] },
  headerCategories: { part: "header", types: ["categoryList"] },
  newsletter: { part: "footer", types: ["storeForm"] },
  countdown: { part: "home", types: ["countdown"] },
  shopTheLook: { part: "home", types: ["hotspot"] },
};

/** Below this OKLCH chroma a colour reads as black, grey or white. */
const NEUTRAL_CHROMA = 0.018;

/**
 * The colour a person would name, from OKLCH hue, with lightness and chroma
 * telling brown from orange and gold, and burgundy from pink. Hex only;
 * neutrals and anything else are "black".
 */
export function colorFamily(hex: string): ThemeColor {
  const color = hexToOklch(hex);
  if (!color) return "black";
  const { l, c, h } = color;
  if (c < NEUTRAL_CHROMA || l < 0.17) return "black";
  if (h >= 340 || h < 12) return l >= 0.47 ? "pink" : "red";
  if (h < 35) {
    if (l >= 0.75) return "pink";
    return h >= 20 && c < 0.1 ? "brown" : "red";
  }
  if (h < 75) return c >= 0.14 && l >= 0.53 ? "orange" : "brown";
  if (h < 112) return c >= 0.1 && l >= 0.6 ? "yellow" : "brown";
  if (h < 180) return "green";
  if (h < 230) return "teal";
  if (h < 282) return "blue";
  return "purple";
}

function nodeTypes(sections: readonly ({ componentTree?: ComponentNode[] } | null | undefined)[]): Set<string> {
  const types = new Set<string>();
  for (const section of sections) walkNodes(section?.componentTree, (node) => types.add(node.type));
  return types;
}

const factsCache = new WeakMap<TemplateDefinition, ThemeFacts>();

/** Cached per template (building a template's config is not free). */
export function themeFacts(template: TemplateDefinition): ThemeFacts {
  let facts = factsCache.get(template);
  if (!facts) {
    const config = templateEssentials(template.config());
    const home = config.pages.find((page) => page.isHome);
    const parts = {
      header: nodeTypes([config.header]),
      home: nodeTypes(home?.content.sections ?? []),
      footer: nodeTypes([config.footer]),
    };
    facts = {
      styles: template.style,
      features: THEME_FEATURES.filter((feature) => FEATURE_NODES[feature].types.some((type) => parts[FEATURE_NODES[feature].part].has(type))),
      // The main colour only: a black theme with a bright accent looks black.
      color: colorFamily(config.designSystem.colors.primary ?? ""),
    };
    factsCache.set(template, facts);
  }
  return facts;
}
