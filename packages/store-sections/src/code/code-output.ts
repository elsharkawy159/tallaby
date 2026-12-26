/**
 * What one code node draws: the cleaned HTML, and with store elements
 * (`store-elements.ts`) that HTML as a small tree with each element in its
 * place. Server only (it runs the cleaner).
 *
 * A render without store elements is `sanitizeCodeHtml` and nothing else, as
 * before. With them:
 *
 * - The cleaner runs first, on the whole output. The tree is read from its
 *   result with the same pattern its own final check used, so every tag and
 *   attribute in it is one the cleaner wrote; the source is never parsed here.
 * - An element stands only where its placeholder is plain text, exactly once.
 *   In an attribute, twice, or removed with its surroundings, no element of
 *   the node is drawn and the HTML is cleaned again without the placeholders
 *   (cleaned HTML is never edited and then trusted).
 * - React draws the boxes around an element, so the HTML must nest as a
 *   browser nests it (no `<div>` in a `<p>`, no link in a link): otherwise the
 *   page the visitor gets and the one React expects would differ.
 */
import { isHeroBannerVideo, liquidHeroKind } from "../elements/hero-banners";
import { FIRST_CARDS } from "../core/types";
import type { RenderableCodeProps } from "./code-props";
import type { CodeIssue } from "./code-issues";
import type { CodePiece } from "./code-pieces";
import { OUTPUT_ATTR, OUTPUT_TAG, decodeOutputEntities, sanitizeCodeHtml, splitDeclarations, type ResizePhoto } from "./sanitize-code";
import { elementPlaceholders, type CollectedElements } from "./store-elements";

export type CodeOutput = {
  /** Cleaned HTML, without the store elements. */
  html: string;
  /** The same HTML with the store elements in it; set only when there are any. */
  tree?: CodePiece[];
};

// Installed Liquid themes still emit <img> for these slots. Keep the HTML
// allowlist unchanged and use only the cleaner's already escaped attributes.
function bannerMedia(html: string, videos: Set<string>): string {
  let out = "";
  let from = 0;
  for (const match of html.matchAll(OUTPUT_TAG)) {
    if (match[2] !== "img") continue;
    const attrs = [...(match[3] ?? "").matchAll(OUTPUT_ATTR)];
    const src = attrs.find((attr) => attr[1] === "src")?.[2];
    if (!src || !videos.has(decodeOutputEntities(src))) continue;
    const kept = attrs.filter((attr) => ["src", "class", "data-setting"].includes(attr[1]!)).map((attr) => attr[0]).join("");
    let start = match.index;
    let end = start + match[0].length;
    // A replacement clears the phone crop, leaving one img in the picture.
    if (html.slice(start - 9, start) === "<picture>" && html.startsWith("</picture>", end)) {
      start -= 9;
      end += 10;
    }
    out += html.slice(from, start) + `<video${kept} autoplay muted loop playsinline preload="metadata" aria-hidden="true" style="width:100%;height:100%;object-fit:cover"></video>`;
    from = end;
  }
  return out + html.slice(from);
}

function bannerVideos(code?: RenderableCodeProps) {
  if (!code || !liquidHeroKind(code.schema)) return;
  const sources = [code.settings.image, code.settings.image_2, ...code.blocks.map((block) => block.settings.image)];
  const videos = sources.filter((src): src is string => typeof src === "string" && isHeroBannerVideo(src));
  return videos.length ? new Set(videos) : undefined;
}

/** Which photos of a code node load first (`photoPriority`). */
export type PhotoPriority = "hero" | "cards";
/** A hero draws up to two photos: the wide one and the phone crop. */
const HERO_PHOTOS = 2;

/**
 * Loads the first screen's photos at once (LCP). `hero`, the page's first
 * section: its photos that aren't lazy get high priority. `cards`, the
 * /products grid: the first cards' photos aren't lazy. Set here on cleaned
 * HTML, never read from the source, so a section can't claim it for itself.
 */
function photoPriority(html: string, priority: PhotoPriority | undefined): string {
  if (!priority) return html;
  let left = priority === "hero" ? HERO_PHOTOS : FIRST_CARDS;
  return html.replace(OUTPUT_TAG, (tag: string, _close: string, name: string) => {
    if (name !== "img" || left === 0) return tag;
    const lazy = tag.includes(' loading="lazy"');
    if (priority === "hero" && lazy) return tag;
    left--;
    return priority === "hero" ? tag.replace("<img", '<img fetchpriority="high"') : tag.replace(' loading="lazy"', ' loading="eager"');
  });
}

export function cleanCodeOutput(rendered: { html: string; elements?: CollectedElements }, nodeId: string, resizePhoto?: ResizePhoto, code?: RenderableCodeProps, priority?: PhotoPriority): { output: CodeOutput; issue?: CodeIssue } {
  const { elements } = rendered;
  const videos = bannerVideos(code);
  const resize = videos && resizePhoto ? (url: string, sizes: string) => videos.has(url) ? { src: url } : resizePhoto(url, sizes) : resizePhoto;
  const clean = (input: string) => {
    const safe = sanitizeCodeHtml(input, { nodeId, resizePhoto: resize });
    return photoPriority(videos ? bannerMedia(safe, videos) : safe, priority);
  };
  const html = clean(rendered.html);
  if (!elements?.calls.length) return { output: { html } };
  const read = readTree(html, elements);
  if (!("issue" in read)) return { output: read };
  return { output: { html: clean(rendered.html.replace(elementPlaceholders(elements.token), "")) }, issue: read.issue };
}

// ---------------------------------------------------------------------------
// Reading the cleaned HTML
// ---------------------------------------------------------------------------

type Box = {
  tag: string;
  attrs: string;
  /** Where its content starts and ends in the HTML. */
  from: number;
  to: number;
  kids: (Box | { from: number; to: number })[];
  parent: Box | null;
  /** A store element is somewhere inside. */
  holds: boolean;
};

const VOID = new Set(["img", "br", "hr", "source"]);
const isBox = (kid: Box["kids"][number]): kid is Box => "tag" in kid;

/** A tag in one of these can't hold a store element: it would be cut out by the browser, or be a control inside a control. */
const NO_ELEMENT_IN = new Set(["p", "a", "button", "summary", "h1", "h2", "h3", "h4", "h5", "h6", "table", "caption", "thead", "tbody", "tfoot", "tr", "td", "th", "svg"]);

function readTree(html: string, elements: CollectedElements): CodeOutput | { issue: CodeIssue } {
  const root: Box = { tag: "", attrs: "", from: 0, to: html.length, kids: [], parent: null, holds: false };
  let open = root;
  let at = 0;
  let looseText = false;
  const text = (to: number) => {
    if (to <= at) return;
    open.kids.push({ from: at, to });
    if (TABLE_BOXES.has(open.tag) && html.slice(at, to).trim()) looseText = true;
  };
  for (const match of html.matchAll(OUTPUT_TAG)) {
    const [whole, close, tag = "", attrs = "", selfClosed] = match;
    text(match.index);
    at = match.index + whole.length;
    if (close) {
      if (open.tag !== tag || !open.parent) return misplaced();
      open.to = match.index;
      open = open.parent;
      continue;
    }
    const box: Box = { tag, attrs, from: at, to: at, kids: [], parent: open, holds: false };
    const wrong = nestingProblem(box);
    if (wrong) return { issue: { code: "element_markup", message: `A section with store elements can't have <${tag}> inside <${wrong}>.`, params: { inner: tag, outer: wrong } } };
    open.kids.push(box);
    if (!selfClosed && !VOID.has(tag)) open = box;
  }
  text(html.length);
  if (open !== root) return misplaced();
  if (looseText) return { issue: { code: "element_markup", message: "A section with store elements can't have text directly inside <table>.", params: { inner: "text", outer: "table" } } };

  // Every placeholder once, as text. Anywhere else (an attribute, a copy, cut out) it isn't found here, or too often.
  const places = new Set<number>();
  const word = elementPlaceholders(elements.token);
  let found = 0;
  let where: string | undefined;
  const visit = (box: Box) => {
    for (const kid of box.kids) {
      if (isBox(kid)) {
        visit(kid);
        continue;
      }
      for (const match of html.slice(kid.from, kid.to).matchAll(word)) {
        found++;
        places.add(Number(match[1]));
        for (let up: Box | null = box; up; up = up.parent) {
          up.holds = true;
          if (NO_ELEMENT_IN.has(up.tag)) where = up.tag;
        }
      }
    }
  };
  visit(root);
  if (where) return { issue: { code: "element_place", message: `A store element can't be inside <${where}>.`, params: { tag: where } } };
  const { length } = elements.calls;
  if (found !== length || places.size !== length || [...places].some((index) => index >= length) || (html.match(word)?.length ?? 0) !== length) return misplaced();

  const pieces = (box: Box): CodePiece[] =>
    box.kids.flatMap((kid): CodePiece[] => {
      if (isBox(kid)) {
        const props = reactProps(kid.attrs);
        if (VOID.has(kid.tag)) return [{ tag: kid.tag, props }];
        return [kid.holds ? { tag: kid.tag, props, kids: pieces(kid) } : { tag: kid.tag, props, html: html.slice(kid.from, kid.to) }];
      }
      return html
        .slice(kid.from, kid.to)
        .split(word)
        .flatMap((part, i): CodePiece[] => (i % 2 ? [{ element: elements.calls[Number(part)]! }] : part ? [decodeOutputEntities(part)] : []));
    });
  return { html: html.replace(word, ""), tree: pieces(root) };
}

const misplaced = (): { issue: CodeIssue } => ({
  issue: { code: "element_once", message: "Each store element must be printed once, between tags: not in an attribute, not captured and printed again." },
});

// ---------------------------------------------------------------------------
// Nesting, as the browser's parser keeps it
// ---------------------------------------------------------------------------

const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
/** Their opening tag ends an open `<p>`. */
const ENDS_P = new Set([
  "article", "aside", "blockquote", "dd", "details", "div", "dl", "dt", "figcaption", "figure", "footer", "header", "hr", "li", "main", "nav", "ol", "p", "pre", "section", "summary", "table", "ul", ...HEADINGS,
]);
/** Anything else directly in one of these is moved out of the table. */
const TABLE_BOXES = new Set(["table", "thead", "tbody", "tfoot", "tr"]);
const TABLE_PARTS = new Set(["caption", "thead", "tbody", "tfoot", "tr", "td", "th"]);
/** A list item in one of these, inside another item, is an item of the inner list (or box). */
const ENDS_ITEM_SEARCH = new Set([...ENDS_P].filter((tag) => tag !== "p" && tag !== "div").concat("td", "th", "caption"));
const SVG_PARTS = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "lineargradient", "radialgradient", "stop", "title"]);

const hasSvgAround = (box: Box | null): boolean => box !== null && (box.tag === "svg" || hasSvgAround(box.parent));

/** The tag around `box` that a browser would close (or move it out of) first; null when it stays where it is. */
function nestingProblem(box: Box): string | null {
  const { tag, parent } = box;
  const around = parent?.tag ?? "";
  // React moves a page title into <head>, out of the section.
  if (tag === "title" && !hasSvgAround(parent)) return around || "div";
  // A missing <tbody> is added inside the table: nothing around it changes.
  if (TABLE_PARTS.has(tag) !== TABLE_BOXES.has(around)) return around || "div";
  if (HEADINGS.has(tag) && HEADINGS.has(around)) return around;
  const item = tag === "li" ? ["li"] : tag === "dd" || tag === "dt" ? ["dd", "dt"] : null;
  let inItem = item !== null;
  for (let up = parent; up; up = up.parent) {
    if (up.tag === "p" && ENDS_P.has(tag)) return "p";
    if (up.tag === "a" && tag === "a") return "a";
    if (up.tag === "svg" && !SVG_PARTS.has(tag.toLowerCase())) return "svg";
    if (inItem && item!.includes(up.tag)) return up.tag;
    if (ENDS_ITEM_SEARCH.has(up.tag)) inItem = false;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Attributes the cleaner wrote, as React names them
// ---------------------------------------------------------------------------

const REACT_NAMES: Record<string, string> = { class: "className", colspan: "colSpan", rowspan: "rowSpan", srcset: "srcSet", datetime: "dateTime", tabindex: "tabIndex", fetchpriority: "fetchPriority" };
const FLAGS = new Set(["open", "reversed", "inert"]);
const camel = (name: string) => name.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

function reactProps(attrs: string): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [, name = "", raw = ""] of attrs.matchAll(OUTPUT_ATTR)) {
    const value = decodeOutputEntities(raw);
    if (name === "style") props.style = styleProps(value);
    else if (FLAGS.has(name)) props[name] = true;
    else if (name.startsWith("data-") || name.startsWith("aria-")) props[name] = value;
    else props[REACT_NAMES[name] ?? camel(name)] = value;
  }
  return props;
}

/** `cleanStyle` wrote it as `prop: value; prop: value`, with every quote and bracket closed. */
function styleProps(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const decl of splitDeclarations(css) ?? []) {
    const colon = decl.indexOf(":");
    const name = decl.slice(0, colon).trim();
    if (colon > 0) out[name.startsWith("--") ? name : camel(name.replace(/^-ms-/, "ms-"))] = decl.slice(colon + 1).trim();
  }
  return out;
}
