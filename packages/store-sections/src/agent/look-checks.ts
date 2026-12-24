/**
 * The look checks of the editor agent (ROADMAP F-142h): code on the rendered
 * HTML and CSS of a code section the AI wrote, whose issues join the one
 * retry. No browser: a few cheap rules that catch what a model gets wrong most
 * often. Pure; the host renders (`checkRendered`) and passes the result in.
 *
 * - `look_empty`: the section draws nothing a shopper can see. Not flagged
 *   for a file built around a `store_element` (the kit newsletter and contact
 *   hide until the seller picks their form, which the AI can't do).
 * - `look_hardcoded_color`: a chromatic colour literal (hex, rgb(), hsl()) in
 *   the CSS instead of the store's `--sf-*` tokens. Not flagged: fallbacks
 *   inside `var(--x, …)`, keywords (`transparent`, `currentColor`, `white`…),
 *   and neutrals (white, black, greys and near-greys such as `#14110d`), which
 *   the kit uses on purpose for text over photos, scrims and shadows.
 *   Reported, but the agent engine drops it (`runEditorAgentTurn`): it never
 *   starts a retry, since the seller may have asked for that colour.
 * - `look_raw_image`: an `<img>` whose photo didn't come from the store: a
 *   `data:` URL, or an absolute URL written in the section file itself
 *   (`image_url` passes the store's picked photo through unchanged, so a URL
 *   that isn't in the file came from the store's data), or, without the file,
 *   an absolute URL on a host not in `imageHosts`.
 * - `look_missing_alt`: an `<img>` with no `alt` attribute (`alt=""` is fine).
 *
 * Every screen size (the canvas and the storefront draw the same CSS from a
 * 360 px phone to a wide computer; the model, told "mobile first", often stops
 * at the phone):
 * - `look_phone_only`: the CSS lays things out (grid or flex) but has no width
 *   media query and nothing fluid (`auto-fit`/`auto-fill`, `clamp()`, `min()`,
 *   `max()`, `vw`, wrapping flex), so tablets and computers get the phone
 *   layout stretched.
 * - `look_no_container`: paragraphs or lists with no width cap anywhere
 *   (`max-width`, `max-inline-size`, `--sf-max-width`, `min()`, `ch`), so lines
 *   run the whole width of a wide screen.
 * - `look_fixed_width`: a width over 360 px (`width`, `min-width`,
 *   `inline-size`, `min-inline-size`, `flex-basis`, or fixed grid tracks that
 *   add up to more) outside a `min-width` media query: it overflows a phone.
 * - `look_cramped_phone`: 4 or more fixed grid columns outside a `min-width`
 *   media query (`repeat(4, …)` or four tracks; `auto-fit`/`auto-fill` adapt).
 * - `look_physical_sides`: left/right properties (`margin-left`,
 *   `padding-right`, `border-left`, `text-align: left`, `float: right`, or a
 *   `left`/`right` offset without its pair in the same rule): the store is also
 *   shown right to left, where they land on the wrong side.
 * - `look_hover_only`: something shown only on `:hover` (opacity, visibility
 *   or display turned on, outside `@media (hover: hover)`) while its normal
 *   state hides it: phones have no hover, so it never appears there.
 *
 * - `look_hardcoded_text`: words written into the template's HTML instead of
 *   a setting (or the `t` filter): the seller can't change them without code,
 *   and a store in two languages shows them in one. Read from the file (Liquid,
 *   tags, comments and entities removed), so store data never counts.
 */

import { splitSectionFile } from "../code/section-file";
import postcss, { type AtRule, type Declaration, type Root, type Rule } from "postcss";

export type LookIssue = {
  code:
    | "look_empty"
    | "look_hardcoded_color"
    | "look_raw_image"
    | "look_missing_alt"
    | "look_phone_only"
    | "look_no_container"
    | "look_fixed_width"
    | "look_cramped_phone"
    | "look_physical_sides"
    | "look_hover_only"
    | "look_hardcoded_text";
  message: string;
};

export type LookCheckInput = {
  html: string;
  css: string;
  /** The section drew store elements (forms): they are in the tree, not the html. */
  hasTree: boolean;
  /** The section's one-file text: an absolute photo URL written in it is a raw image. */
  file?: string;
  /** Hosts of the store's own images (e.g. the storage host); used only for URLs when `file` is absent. */
  imageHosts?: readonly string[];
};

/** Real storefront tokens (`storefrontCssVars()`), named in the colour message. */
export const LOOK_COLOR_TOKENS = ["--sf-brand", "--sf-ink", "--sf-paper", "--sf-muted", "--sf-line", "--sf-shelf"] as const;

/** A colour whose channels differ by at most this much (0–255) is a neutral. */
const NEUTRAL_SPREAD = 24;
const MAX_LISTED = 3;
const MAX_LISTED_LENGTH = 80;

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

const STORE_ELEMENT = /\{%-?\s*store_element\b/;
const VISIBLE_ELEMENT =/<(img|svg|video|picture|iframe|input|button|select|textarea|canvas|hr)\b/i;

function isEmpty(html: string): boolean {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, "");
  if (VISIBLE_ELEMENT.test(withoutComments)) return false;
  const text = withoutComments
    .replace(/<(style|template)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .trim();
  return text.length === 0;
}

const IMG_TAG = /<img\b[^>]*>/gi;
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
};
const hasAttr = (tag: string, name: string) => new RegExp(`\\s${name}(?:\\s*=|[\\s/>])`, "i").test(tag);
const decodeEntities = (value: string) => value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const short = (value: string) => (value.length > MAX_LISTED_LENGTH ? `${value.slice(0, MAX_LISTED_LENGTH - 1)}…` : value);

function hostOf(url: string): string | null {
  try {
    return new URL(url.startsWith("//") ? `https:${url}` : url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isRawImage(src: string, input: LookCheckInput): boolean {
  const url = decodeEntities(src.trim());
  if (/^data:/i.test(url)) return true;
  if (!/^(?:https?:)?\/\//i.test(url)) return false;
  if (input.file !== undefined) return input.file.includes(url) || input.file.includes(src.trim());
  if (!input.imageHosts) return false;
  const host = hostOf(url);
  return host !== null && !input.imageHosts.some((h) => h.toLowerCase() === host);
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

/** Removes every `name(…)` call (balanced parentheses) of the given function names. */
function stripCalls(css: string, names: readonly string[]): string {
  const re = new RegExp(`\\b(?:${names.join("|")})\\(`, "gi");
  let out = css;
  for (let guard = 0; guard < 10_000; guard++) {
    re.lastIndex = 0;
    const m = re.exec(out);
    if (!m) break;
    let depth = 0;
    let end = out.length;
    for (let i = m.index + m[0].length - 1; i < out.length; i++) {
      if (out[i] === "(") depth++;
      else if (out[i] === ")" && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    out = `${out.slice(0, m.index)} ${out.slice(end)}`;
  }
  return out;
}

const spreadOf = (r: number, g: number, b: number) => Math.max(r, g, b) - Math.min(r, g, b);

function hexChromatic(hex: string): boolean | null {
  const h = hex.slice(1);
  if (![3, 4, 6, 8].includes(h.length)) return null;
  const full = h.length <= 4 ? [...h.slice(0, 3)].map((c) => c + c).join("") : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return spreadOf(r!, g!, b!) > NEUTRAL_SPREAD;
}

/** The numbers of an rgb()/hsl() body, commas or spaces, alpha after "/" or a 4th value ignored. */
function channels(body: string): string[] | null {
  const parts = body.replace(/\/.*$/, "").split(/[\s,]+/).filter(Boolean);
  if (parts.length < 3 || parts.slice(0, 3).some((p) => !/^-?[\d.]+(?:%|deg|turn|rad|grad)?$/i.test(p))) return null;
  return parts.slice(0, 3);
}

function rgbChromatic(body: string): boolean | null {
  const parts = channels(body);
  if (!parts) return null;
  const [r, g, b] = parts.map((p) => (p.endsWith("%") ? (parseFloat(p) * 255) / 100 : parseFloat(p)));
  return spreadOf(r!, g!, b!) > NEUTRAL_SPREAD;
}

function hslChromatic(body: string): boolean | null {
  const parts = channels(body);
  if (!parts) return null;
  const s = Math.min(100, Math.max(0, parseFloat(parts[1]!))) / 100;
  const l = Math.min(100, Math.max(0, parseFloat(parts[2]!))) / 100;
  // The channel spread of an HSL colour is its chroma, (1 − |2L − 1|)·S, scaled to 255.
  const chroma = (1 - Math.abs(2 * l - 1)) * s * 255;
  return chroma > NEUTRAL_SPREAD;
}

const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?)\(([^()]*)\)/gi;

/** The chromatic colour literals in declaration values, outside var() fallbacks, url() and strings. */
export function hardcodedColors(css: string): string[] {
  const clean = stripCalls(css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""'), ["var", "url"]);
  const found = new Set<string>();
  // A declaration value ends at ";" or "}"; a selector (with "#id" or ":not(…)") ends at "{".
  for (const decl of clean.matchAll(/[\w-]+\s*:\s*([^;{}]+)(?=[;}])/g)) {
    for (const m of decl[1]!.matchAll(COLOR_LITERAL)) {
      const literal = m[0];
      const fn = m[1]?.toLowerCase();
      const chromatic = !fn ? hexChromatic(literal) : fn.startsWith("rgb") ? rgbChromatic(m[2]!) : hslChromatic(m[2]!);
      if (chromatic) found.add(literal.replace(/\s+/g, " "));
    }
  }
  return [...found];
}

// ---------------------------------------------------------------------------
// Every screen size
// ---------------------------------------------------------------------------

/** The narrowest phone the storefront supports. */
export const LOOK_PHONE_WIDTH = 360;
/** Fixed grid columns outside a `min-width` query from which a phone is cramped. */
export const LOOK_MAX_PHONE_COLUMNS = 3;

const WIDTH_QUERY = /\b(?:min|max)-(?:width|inline-size)\b|\b(?:width|inline-size)\s*[<>]/i;
const NARROW_QUERY = /\bmax-(?:width|inline-size)\b|\b(?:width|inline-size)\s*<|>\s*=?\s*(?:width|inline-size)\b/i;
const WIDE_QUERY = /\bmin-(?:width|inline-size)\b|\b(?:width|inline-size)\s*>|[<]\s*(?:width|inline-size)\b/i;
const FLUID_VALUE = /\bauto-(?:fit|fill)\b|\b(?:clamp|min|max)\(|\d(?:\.\d+)?d?vw\b/i;
const CAP_VALUE = /\bmin\(|\bclamp\(|\d(?:\.\d+)?ch\b|--sf-max-width/i;
const FIXED_WIDTH_PROPS = new Set(["width", "min-width", "inline-size", "min-inline-size", "flex-basis"]);
const PHYSICAL_PROP = /^(?:margin|padding|scroll-margin|scroll-padding)-(?:left|right)$|^border-(?:left|right)(?:-|$)/i;

/** The at-rules a declaration sits in. */
function atRulesOf(decl: Declaration): AtRule[] {
  const out: AtRule[] = [];
  for (let node = decl.parent; node; node = node.parent as typeof node) {
    if (node.type === "atrule") out.push(node as AtRule);
    if (node.type === "root") break;
  }
  return out;
}

/** Inside a media query for wider screens (where wide values are meant). */
const inWideQuery = (decl: Declaration) => atRulesOf(decl).some((a) => a.name.toLowerCase() === "media" && WIDE_QUERY.test(a.params));
/** Inside @keyframes (frames are not layout). */
const inKeyframes = (decl: Declaration) => atRulesOf(decl).some((a) => /keyframes$/i.test(a.name));

/** "selector|prop" of a declaration in a plain rule (for desktop-first overrides). */
function ruleKey(decl: Declaration): string | null {
  const rule = decl.parent;
  return rule?.type === "rule" ? `${(rule as Rule).selector.replace(/\s+/g, " ").trim()}|${decl.prop.toLowerCase()}` : null;
}

/** The px of a plain length value (`600px`), or null for anything else (calc, %, var…). */
function plainPx(value: string): number | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)px\s*(?:!important)?\s*$/i.exec(value);
  return m ? parseFloat(m[1]!) : null;
}

/** The fixed tracks of a `grid-template-columns` value: their count and their px total; null when it adapts (auto-fit/fill) or can't be read. */
function gridTracks(value: string): { count: number; px: number } | null {
  const v = value.replace(/!important/i, "").trim();
  if (/\bauto-(?:fit|fill)\b|\bsubgrid\b|\bmasonry\b|\[|var\(/i.test(v)) return null;
  const repeat = /^repeat\(\s*(\d+)\s*,\s*(.+)\)$/i.exec(v);
  const tracks = repeat ? Array.from({ length: Math.min(Number(repeat[1]), 24) }, () => repeat[2]!.trim()) : splitTracks(v);
  if (!tracks || tracks.length === 0) return null;
  let px = 0;
  for (const track of tracks) {
    // A fixed track, or the fixed minimum of minmax(240px, 1fr).
    const min = /^minmax\(\s*(\d+(?:\.\d+)?)px\s*,/i.exec(track);
    px += plainPx(track) ?? (min ? parseFloat(min[1]!) : 0);
  }
  return { count: tracks.length, px };
}

/** Top-level space-separated tracks (parentheses kept together); null when a repeat() is mixed in. */
function splitTracks(value: string): string[] | null {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (current) out.push(current);
      current = "";
    } else current += ch;
  }
  if (current) out.push(current);
  return out.some((t) => /^repeat\(/i.test(t)) ? null : out;
}

const HOVER = /:hover\b/i;
const HOVER_ALL = /:hover\b/gi;
const HOVER_QUERY = /\bhover\s*:\s*hover\b/i;
const ZERO = /^\s*0(?:\.0+)?\s*$/;
const hides = (prop: string, value: string) =>
  (prop === "opacity" && ZERO.test(value)) || (prop === "visibility" && /^\s*hidden\b/i.test(value)) || (prop === "display" && /^\s*none\b/i.test(value));
const shows = (prop: string, value: string) =>
  (prop === "opacity" && !ZERO.test(value)) || (prop === "visibility" && /^\s*visible\b/i.test(value)) || (prop === "display" && !/^\s*none\b/i.test(value));
/** A selector compared as text: one space between parts, no space around combinators. */
const normSelector = (sel: string) => sel.replace(/\s*([>+~])\s*/g, "$1").replace(/\s+/g, " ").trim();

function parseCss(css: string): Root | null {
  try {
    return postcss.parse(css);
  } catch {
    return null;
  }
}

/** The every-screen-size issues of one section's CSS (empty when the CSS can't be parsed). */
function screenIssues(css: string, html: string): LookIssue[] {
  if (!css.trim()) return [];
  const root = parseCss(css);
  if (!root) return [];
  let hasLayout = false;
  let hasWidthQuery = false;
  let fluid = false;
  let capped = false;
  const fixed: string[] = [];
  const cramped: string[] = [];
  const physical = new Set<string>();
  const hidden = new Set<string>();
  const hoverShown: string[] = [];

  // Desktop-first: a value that a narrow-screen query sets again for the same selector is not the phone value.
  const narrowed = new Set<string>();
  root.walkAtRules((a) => {
    if (a.name.toLowerCase() !== "media" || !WIDTH_QUERY.test(a.params)) return;
    hasWidthQuery = true;
    if (!NARROW_QUERY.test(a.params)) return;
    a.walkDecls((d) => {
      const key = ruleKey(d);
      if (key) narrowed.add(key);
    });
  });
  root.walkDecls((decl) => {
    if (inKeyframes(decl)) return;
    const prop = decl.prop.toLowerCase();
    const value = decl.value;
    if (prop.startsWith("--")) {
      if (FLUID_VALUE.test(value)) fluid = true;
      if (CAP_VALUE.test(value)) capped = true;
      return;
    }
    if (prop === "display" && /\b(?:inline-)?(?:grid|flex)\b/i.test(value)) hasLayout = true;
    if (prop === "flex-wrap" && /\bwrap\b/i.test(value)) fluid = true;
    if (FLUID_VALUE.test(value)) fluid = true;
    if ((prop === "max-width" || prop === "max-inline-size") && !/^\s*(?:none|100%|initial|unset)\s*$/i.test(value)) capped = true;
    if (CAP_VALUE.test(value) && /(?:^|-)(?:width|inline-size|columns)$/.test(prop)) capped = true;

    const rule = decl.parent?.type === "rule" ? (decl.parent as Rule) : null;
    if (rule && hides(prop, value)) for (const sel of rule.selectors) if (!HOVER.test(sel)) hidden.add(normSelector(sel));
    if (rule && shows(prop, value) && !atRulesOf(decl).some((a) => HOVER_QUERY.test(a.params))) {
      for (const sel of rule.selectors) if (HOVER.test(sel)) hoverShown.push(sel);
    }

    if (PHYSICAL_PROP.test(prop)) physical.add(prop);
    else if (prop === "text-align" && /^\s*(?:left|right)\b/i.test(value)) physical.add(`text-align: ${value.trim()}`);
    else if (prop === "float" && /^\s*(?:left|right)\b/i.test(value)) physical.add(`float: ${value.trim()}`);
    else if (prop === "left" || prop === "right") {
      const pair = prop === "left" ? "right" : "left";
      const rule = decl.parent;
      const paired = rule?.type === "rule" && rule.some((n) => n.type === "decl" && n.prop.toLowerCase() === pair);
      if (!paired) physical.add(prop);
    }

    if (inWideQuery(decl)) return;
    const key = ruleKey(decl);
    if (key && narrowed.has(key) && !atRulesOf(decl).some((a) => NARROW_QUERY.test(a.params))) return;
    if (FIXED_WIDTH_PROPS.has(prop)) {
      const px = plainPx(value);
      if (px !== null && px > LOOK_PHONE_WIDTH) fixed.push(`${prop}: ${value.trim()}`);
    }
    if (prop === "grid-template-columns" || prop === "grid-template") {
      const columns = prop === "grid-template" ? value.split("/")[1] : value;
      const tracks = columns ? gridTracks(columns) : null;
      if (tracks && tracks.count > LOOK_MAX_PHONE_COLUMNS) cramped.push(`${prop}: ${value.trim()}`);
      if (tracks && tracks.px > LOOK_PHONE_WIDTH) fixed.push(`${prop}: ${value.trim()}`);
    }
  });

  const issues: LookIssue[] = [];
  // ".card:hover .card__btn" shows ".card .card__btn": the target is the selector with its :hover taken out.
  const hoverOnly = hoverShown.filter((sel) => hidden.has(normSelector(sel.replace(HOVER_ALL, ""))));
  if (hoverOnly.length) {
    issues.push({
      code: "look_hover_only",
      message: `Something appears only on hover (${listed([...new Set(hoverOnly.map((h) => h.trim()))])}), and phones have no hover: show it by default and keep hover-only effects inside @media (hover: hover).`,
    });
  }
  if (hasLayout && !hasWidthQuery && !fluid) {
    issues.push({
      code: "look_phone_only",
      message:
        "The CSS has one layout for every screen: add @media (min-width: 768px) and @media (min-width: 1024px) rules that use the room on tablets and computers (more columns, photo beside the text, bigger headings and spacing), or fluid sizes (repeat(auto-fit, minmax(min(100%, 240px), 1fr)), clamp()).",
    });
  }
  if (!capped && /<(?:p|li)\b/i.test(html)) {
    issues.push({
      code: "look_no_container",
      message: "Nothing caps the content width, so lines run across a whole wide screen: wrap the content in a container with max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 48px).",
    });
  }
  if (fixed.length) {
    issues.push({
      code: "look_fixed_width",
      message: `A fixed width wider than a ${LOOK_PHONE_WIDTH} px phone (${listed([...new Set(fixed)])}) overflows phones: use max-width/max-inline-size, %, min(100%, …) or move it into @media (min-width: 768px).`,
    });
  }
  if (cramped.length) {
    issues.push({
      code: "look_cramped_phone",
      message: `More than ${LOOK_MAX_PHONE_COLUMNS} columns on phones (${listed([...new Set(cramped)])}) is cramped: use 1 or 2 columns in the base rules and add columns in @media (min-width: 768px) and (min-width: 1024px), or repeat(auto-fit, minmax(min(100%, 200px), 1fr)).`,
    });
  }
  if (physical.size) {
    issues.push({
      code: "look_physical_sides",
      message: `Left/right CSS (${listed([...physical])}) lands on the wrong side in Arabic (right to left): use margin-inline-start/end, padding-inline, border-inline-start/end, inset-inline-start/end and text-align: start/end.`,
    });
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Words in the HTML
// ---------------------------------------------------------------------------

/** A word: two letters or more in any script (digits, signs and single letters such as "×" or "x" are layout). */
const WORD = /\p{L}{2,}/u;
/** `{% if shop.locale == "ar" %}…{% else %}…{% endif %}` with both branches short plain text (at most 40 characters each). */
const LOCALE_LABEL = /\{%-?\s*if\s+shop\.locale\s*==\s*["']ar["']\s*-?%\}[^{}<>]{0,40}\{%-?\s*else\s*-?%\}[^{}<>]{0,40}\{%-?\s*endif\s*-?%\}/g;
/** Names written the same in every language (a "WhatsApp" label next to the number). */
const BRAND_NAMES = /\b(?:WhatsApp|Instagram|Facebook|TikTok|YouTube|Telegram|Snapchat|Messenger|LinkedIn|Pinterest)\b/g;

/** The words written into a file's template, outside Liquid, tags, comments and entities (at most a few, for the message). */
export function hardcodedTexts(file: string): string[] {
  let source: string;
  try {
    source = splitSectionFile(file).source;
  } catch {
    return [];
  }
  const text = source
    .replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, " ")
    .replace(/\{%-?\s*raw\s*-?%\}[\s\S]*?\{%-?\s*endraw\s*-?%\}/g, " ")
    // A short word in both languages (the kit's `tr`, e.g. "منتج" / "products" after a count) is a built-in label, not copy.
    .replace(LOCALE_LABEL, " ")
    // A capture with no HTML builds a value (class names, inline style variables), not page text.
    .replace(/\{%-?\s*capture\b[^%]*-?%\}[^<]*?\{%-?\s*endcapture\s*-?%\}/g, " ")
    .replace(/\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(svg|style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?[a-z!][^>"']*(?:"[^"]*"[^>"']*|'[^']*'[^>"']*)*>/gi, "\n")
    .replace(/&[a-z0-9#]+;/gi, " ");
  const found: string[] = [];
  for (const chunk of text.split("\n")) {
    const line = chunk.replace(/\s+/g, " ").trim();
    if (WORD.test(line.replace(BRAND_NAMES, " ")) && !found.includes(line)) found.push(line);
    if (found.length > MAX_LISTED) break;
  }
  return found;
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

const listed = (items: readonly string[]) => items.slice(0, MAX_LISTED).map(short).join(", ") + (items.length > MAX_LISTED ? ", …" : "");

/** The look issues of one rendered code section, at most one per code. */
export function lookChecks(input: LookCheckInput): LookIssue[] {
  const issues: LookIssue[] = [];
  const html = typeof input.html === "string" ? input.html : "";
  const css = typeof input.css === "string" ? input.css : "";

  // A section built around a platform element (a form) stays hidden until the seller picks it: not an AI mistake.
  const waitsForPick = input.file !== undefined && STORE_ELEMENT.test(input.file);
  if (!input.hasTree && !waitsForPick && isEmpty(html)) {
    issues.push({ code: "look_empty", message: "The section draws nothing a shopper can see: check the Liquid conditions and the setting defaults." });
  }

  const colors = hardcodedColors(css);
  if (colors.length) {
    const tokens = LOOK_COLOR_TOKENS.map((t) => `var(${t})`).join(", ");
    issues.push({ code: "look_hardcoded_color", message: `The CSS uses fixed colours (${listed(colors)}); use the store's colour tokens instead, such as ${tokens}.` });
  }

  const raw: string[] = [];
  let missingAlt = 0;
  for (const tag of html.match(IMG_TAG) ?? []) {
    const src = attr(tag, "src");
    if (src !== null && isRawImage(src, input)) raw.push(/^data:/i.test(src.trim()) ? "a data: URL" : decodeEntities(src.trim()));
    if (!hasAttr(tag, "alt")) missingAlt++;
  }
  if (raw.length) {
    issues.push({
      code: "look_raw_image",
      message: `A photo is written into the code (${listed([...new Set(raw)])}); take photos from settings (an image_picker setting, or product.featured_image) through the image_url filter.`,
    });
  }
  if (missingAlt) {
    issues.push({ code: "look_missing_alt", message: `${missingAlt === 1 ? "An <img> has" : `${missingAlt} <img> tags have`} no alt text; add alt (from a setting or the product title).` });
  }
  issues.push(...screenIssues(css, html));
  const texts = input.file !== undefined ? hardcodedTexts(input.file) : [];
  if (texts.length) {
    issues.push({
      code: "look_hardcoded_text",
      message: `Text is written into the HTML (${listed(texts.map((t) => `"${t}"`))}): make each a text setting with "ar" and "en" defaults (or a block setting for repeated items) and print it with {{ section.settings.id }}, so the seller can change it.`,
    });
  }
  return issues;
}
