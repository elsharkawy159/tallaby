/**
 * Shared section style (background, space, width) for every kit body section,
 * added once by `composeSection` instead of in each section file.
 *
 * Three settings under a "Section style" header:
 * - `section_tone`: `default` (as designed) | `alt` (the theme's soft surface,
 *   `--sf-shelf`) | `dark` (the theme's ink as the background, its paper as the text).
 * - `section_space`: `default` | `none` | `small` | `medium` | `large`: the
 *   section's top and bottom padding.
 * - `section_width`: `default` | `boxed` (a rounded panel inside the page width;
 *   on the page colour it takes the soft surface, else it can't be seen) |
 *   `full` (the content spans the page).
 *
 * How it draws: with every setting at its default the markup prints nothing
 * more (the added Liquid tags print nothing and strip no whitespace), so the
 * rendered HTML is byte-for-byte what the section drew before. Otherwise the
 * section's markup is wrapped in `<div class="sx sx--…">`, whose CSS (scoped to
 * the section like the rest of its stylesheet, `CLAUDE.md` rule 9; no JS)
 * re-points the `--sf-*` tokens for the section's elements: the wrapper keeps
 * the page's values in `--sx-*`, and its children read the swapped ones (two
 * levels, since a custom property that reads itself on one element is a cycle).
 *
 * Dark keeps every pair readable from the theme's own ink/paper pair: text is
 * the paper, muted text and lines are paper mixed into the ink, and the brand
 * becomes a light tint of itself (paper-heavy) with ink text, so brand-coloured
 * text and buttons stay readable on a dark band whatever the brand colour
 * (`section-style.test.ts` checks every Liquid theme's palette).
 *
 * Space and width act on the section's content container, `.wrap` by default
 * (nearly every kit section's single outer container). A section whose space
 * or width lives elsewhere says so in `KitSection.style`; `false` drops that
 * setting (heroes keep their own height, so they take the background only).
 * Header, footer and popups set `style: false` and get none of this.
 */
import { bi } from "./snippets/i18n";

/** Where a section's space and width live. Omitted: `.wrap` for both (when the markup has one). */
export type SectionStyleSpec = {
  /** Elements whose `padding-block` is the section's top and bottom space, or separate start/end elements; `false`: no space setting. */
  space?: string | { start: string; end: string } | false;
  /** Elements whose `max-inline-size` caps the content (`full` lifts it); `false`: no width setting. */
  width?: string | false;
};

export const SECTION_STYLE_IDS = ["section_tone", "section_space", "section_width"] as const;

export const SECTION_TONES = ["default", "alt", "dark"] as const;
export const SECTION_SPACES = ["default", "none", "small", "medium", "large"] as const;
export const SECTION_WIDTHS = ["default", "boxed", "full"] as const;

/** `section_space` values, as `padding-block`. `medium` is the kit's `.wrap` default. */
export const SPACE_VALUES: Record<Exclude<(typeof SECTION_SPACES)[number], "default">, string> = {
  none: "0px",
  small: "clamp(16px, 2vw, 28px)",
  medium: "clamp(36px, 4.5vw, 72px)",
  large: "clamp(64px, 8vw, 128px)",
};

/**
 * The dark tone's token mix, as `color-mix(in srgb, <paper> N%, <ink>)` shares
 * of the paper (the test recomputes them). Brand: `<brand> N%` into the paper.
 */
export const DARK_MIX = { muted: 72, line: 22, shelf: 9, brand: 28 } as const;

const resolve = (spec: SectionStyleSpec | false | undefined, markup: string): { space: SectionStyleSpec["space"]; width: SectionStyleSpec["width"] } | null => {
  if (spec === false) return null;
  const hasWrap = /class="wrap[ "]/.test(markup);
  return {
    space: spec?.space ?? (hasWrap ? ".wrap" : false),
    width: spec?.width ?? (hasWrap ? ".wrap" : false),
  };
};

const opt = (value: string, ar: string, en: string) => ({ value, label: bi(ar, en) });
const DEFAULT_OPT = opt("default", "عادي", "Default");

/** Short labels: every option is pretty-printed into each section file, which has a size budget. */
function settings(space: boolean, width: boolean): unknown[] {
  return [
    { type: "header", content: bi("شكل القسم", "Section style") },
    { id: "section_tone", type: "select", label: bi("الخلفية", "Background"), default: "default", options: [DEFAULT_OPT, opt("alt", "هادئة", "Soft"), opt("dark", "داكنة", "Dark")] },
    ...(space
      ? [{ id: "section_space", type: "select", label: bi("المسافة", "Spacing"), default: "default", options: [DEFAULT_OPT, opt("none", "بدون", "None"), opt("small", "صغيرة", "Small"), opt("medium", "متوسطة", "Medium"), opt("large", "كبيرة", "Large")] }]
      : []),
    ...(width ? [{ id: "section_width", type: "select", label: bi("العرض", "Width"), default: "default", options: [DEFAULT_OPT, opt("boxed", "إطار", "Boxed"), opt("full", "كامل", "Full")] }] : []),
  ];
}

/**
 * Prints nothing at the defaults (no whitespace control, so the section's own
 * markup is untouched). `sx_c` gathers the wrapper's modifier classes; a
 * select's value is always one of its options (`normalizeSettingValue`).
 */
function prefix(space: boolean, width: boolean): string {
  const set = (id: string) => `sx.${id} != blank and sx.${id} != "default"`;
  return [
    `{% assign sx = section.settings %}{% capture sx_c %}`,
    `{% if ${set("section_tone")} %} sx--t-{{ sx.section_tone }}${width ? `{% elsif sx.section_width == "boxed" %} sx--t-alt` : ""}{% endif %}`,
    space ? `{% if ${set("section_space")} %} sx--sp sx--sp-{{ sx.section_space }}{% endif %}` : "",
    width ? `{% if ${set("section_width")} %} sx--w-{{ sx.section_width }}{% endif %}` : "",
    `{% endcapture %}{% if sx_c != "" %}<div class="sx{{ sx_c }}">{% endif %}`,
  ].join("");
}

const SUFFIX = `{% if sx_c != "" %}</div>{% endif %}`;

const mix = (a: string, share: number, b: string) => `color-mix(in srgb,var(${a}) ${share}%,var(${b}))`;
const list = (selectors: string) => selectors.split(",").map((part) => part.trim()).filter(Boolean);
/** `.sx.<modifier> <sel>`, one rule for several selectors through `:is()` (same specificity: two classes and one). */
const within = (modifier: string, selectors: string) => {
  const sels = list(selectors);
  return `.sx.${modifier} ${sels.length > 1 ? `:is(${sels.join(",")})` : sels[0]}`;
};

/** Compact on purpose (each section file has a size budget). The page's tokens are kept in `--sxi/--sxp/--sxs/--sxb` on the wrapper. */
function css(space: SectionStyleSpec["space"], width: SectionStyleSpec["width"]): string {
  const lines = [
    `.sx{--sxi:var(--sf-ink);--sxp:var(--sf-paper);--sxs:var(--sf-shelf);--sxb:var(--sf-brand)}`,
    `.sx--t-alt{background:var(--sxs)}`,
    `.sx--t-alt>*{--sf-paper:var(--sxs);--sf-shelf:var(--sxp)}`,
    `.sx--t-dark{background:var(--sxi);color-scheme:dark}`,
    `.sx--t-dark>*{--sf-paper:var(--sxi);--sf-ink:var(--sxp);--sf-muted:${mix("--sxp", DARK_MIX.muted, "--sxi")};--sf-line:${mix("--sxp", DARK_MIX.line, "--sxi")};--sf-shelf:${mix("--sxp", DARK_MIX.shelf, "--sxi")};--sf-brand:${mix("--sxb", DARK_MIX.brand, "--sxp")};--sf-brand-ink:var(--sxi)}`,
  ];
  if (space) {
    lines.push(Object.entries(SPACE_VALUES).map(([name, value]) => `.sx--sp-${name}{--sxy:${value.replace(/, /g, ",")}}`).join(""));
    if (typeof space === "string") lines.push(`${within("sx--sp", space)}{padding-block:var(--sxy)}`);
    else lines.push(`${within("sx--sp", space.start)}{padding-block-start:var(--sxy)}`, `${within("sx--sp", space.end)}{padding-block-end:var(--sxy)}`);
  }
  if (width) {
    lines.push(
      `.sx--w-boxed{max-inline-size:min(var(--sf-max-width),calc(100% - 32px));margin:12px auto;border-radius:var(--sf-radius);overflow:clip}`,
      `${within("sx--w-full", width)}{max-inline-size:none}`,
    );
  }
  return lines.join("\n");
}

/** What a body section gains; null when it takes no style (`style: false`). */
export function sectionStyleParts(spec: SectionStyleSpec | false | undefined, markup: string): { prefix: string; suffix: string; css: string; settings: unknown[] } | null {
  const resolved = resolve(spec, markup);
  if (!resolved) return null;
  const space = resolved.space !== false && resolved.space !== undefined;
  const width = resolved.width !== false && resolved.width !== undefined;
  return { prefix: prefix(space, width), suffix: SUFFIX, css: css(resolved.space, resolved.width), settings: settings(space, width) };
}
