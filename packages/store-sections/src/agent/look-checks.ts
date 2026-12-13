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
 */

export type LookIssue = { code: "look_empty" | "look_hardcoded_color" | "look_raw_image" | "look_missing_alt"; message: string };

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
  return issues;
}
