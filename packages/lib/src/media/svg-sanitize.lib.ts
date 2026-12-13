/**
 * A strict allowlist sanitiser for a standalone SVG logo (F-142k). Pure, no
 * DOM. The SVG is tokenised and rebuilt from allowed elements and attributes
 * only, with every value decoded, checked and escaped again.
 *
 * Refused (null), never "cleaned": script and other active elements
 * (foreignObject, animation, links, images, iframes …), any `on*` attribute,
 * an href that is not an internal `#id`, `javascript:`/`data:` and external
 * `url(…)` anywhere, a DOCTYPE or entity declaration, CDATA, processing
 * instructions other than the leading XML declaration, broken nesting, and
 * oversized input. Harmless unknown elements (editor metadata) are dropped
 * with their content, and unknown attributes are dropped.
 */

export const MAX_LOGO_SVG_CHARS = 200_000;
const MAX_ELEMENTS = 5_000;
const MAX_DEPTH = 64;

const XMLNS_SVG = "http://www.w3.org/2000/svg";
const XMLNS_XLINK = "http://www.w3.org/1999/xlink";

const ALLOWED_ELEMENTS = new Set([
  "svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon",
  "defs", "linearGradient", "radialGradient", "stop", "title", "desc", "use", "clipPath", "style",
]);
const ELEMENT_BY_LOWER = new Map([...ALLOWED_ELEMENTS].map((name) => [name.toLowerCase(), name]));

/** Present anywhere means the whole SVG is refused. */
const FORBIDDEN_ELEMENTS = new Set([
  "script", "foreignobject", "iframe", "embed", "object", "image", "feimage", "a", "handler", "listener",
  "animate", "animatemotion", "animatetransform", "animatecolor", "set", "discard", "audio", "video",
  "canvas", "html", "body", "meta", "link", "base", "form", "input", "button", "textarea", "frame", "frameset",
]);

/** Elements whose text content is kept. */
const TEXT_ELEMENTS = new Set(["title", "desc", "style"]);

const ALLOWED_ATTRIBUTES = new Set([
  "id", "class", "style", "transform", "viewBox", "width", "height", "x", "y", "x1", "y1", "x2", "y2",
  "cx", "cy", "r", "rx", "ry", "fx", "fy", "d", "points", "pathLength", "preserveAspectRatio", "version",
  "fill", "fill-opacity", "fill-rule", "clip-rule", "clip-path", "clipPathUnits", "stroke", "stroke-width",
  "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset",
  "stroke-opacity", "opacity", "color", "display", "visibility", "vector-effect", "shape-rendering",
  "offset", "stop-color", "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod",
  "href", "xlink:href", "xmlns", "xmlns:xlink", "role", "aria-label", "aria-hidden", "focusable",
  "mix-blend-mode", "isolation", "overflow",
]);
const ATTRIBUTE_BY_LOWER = new Map([...ALLOWED_ATTRIBUTES].map((name) => [name.toLowerCase(), name]));

const INTERNAL_REF = /^#[A-Za-z_][\w.-]{0,127}$/;
/** Elements that may point at another element of the same SVG. */
const HREF_ELEMENTS = new Set(["use", "linearGradient", "radialGradient"]);

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

class Refused extends Error {}

/** XML character references and the five predefined entities; any other named entity is refused. */
function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);?/gi, (_match, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) throw new Refused();
      return String.fromCodePoint(code);
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    if (named === undefined) throw new Refused();
    return named;
  });
}

const escapeText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (text: string) => escapeText(text).replace(/"/g, "&quot;");

/** CSS (a `style` attribute or element) that can't load or run anything. */
function cssIsSafe(css: string): boolean {
  if (/[\\<]|@import|@font-face|@namespace|expression\s*\(|javascript:|vbscript:|data:|-moz-binding|behavior\s*:|image-set\s*\(|src\s*\(/i.test(css)) return false;
  for (const match of css.matchAll(/url\s*\(\s*(['"]?)([^'")]*)\1\s*\)/gi)) {
    if (!INTERNAL_REF.test(match[2]!.trim())) return false;
  }
  // A `url(` the pattern above did not read (odd quoting) is refused.
  const urls = css.match(/url\s*\(/gi)?.length ?? 0;
  const readable = [...css.matchAll(/url\s*\(\s*(['"]?)([^'")]*)\1\s*\)/gi)].length;
  return urls === readable;
}

/** A clean attribute value, or null to drop it; throws `Refused` for a dangerous one. */
function cleanAttribute(element: string, name: string, raw: string): string | null {
  const value = decode(raw);
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) throw new Refused();
  const squashed = value.replace(/\s+/g, "").toLowerCase();
  if (/(java|vb|live)script:|data:/.test(squashed)) throw new Refused();
  if (name === "xmlns") {
    if (value.trim() !== XMLNS_SVG) throw new Refused();
    return XMLNS_SVG;
  }
  if (name === "xmlns:xlink") return value.trim() === XMLNS_XLINK ? XMLNS_XLINK : null;
  if (name === "href" || name === "xlink:href") {
    if (!HREF_ELEMENTS.has(element) || !INTERNAL_REF.test(value.trim())) throw new Refused();
    return value.trim();
  }
  if (/url\s*\(/i.test(value) || name === "style") {
    if (!cssIsSafe(value)) throw new Refused();
  }
  return value.length > 20_000 ? null : value;
}

const TAG_RE = /^<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s"'=<>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/;
const ATTR_RE = /\s+([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;

/**
 * A safe copy of a standalone SVG logo, or null when it isn't a single SVG
 * document or carries anything that could run or load something.
 */
export function sanitizeLogoSvg(svg: string): string | null {
  if (typeof svg !== "string" || svg.length === 0 || svg.length > MAX_LOGO_SVG_CHARS) return null;
  try {
    return sanitize(svg);
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
}

function sanitize(input: string): string {
  let rest = input.replace(/^﻿/, "").trimStart();
  const declaration = /^<\?xml[^?]*\?>/.exec(rest);
  if (declaration) rest = rest.slice(declaration[0].length);

  const out: string[] = [];
  /** Open elements; `kept` false = dropped with its content. */
  const stack: { name: string; kept: boolean }[] = [];
  let elements = 0;
  let rootClosed = false;
  const dropping = () => stack.some((entry) => !entry.kept);

  while (rest.length) {
    if (rest.startsWith("<!--")) {
      const end = rest.indexOf("-->", 4);
      if (end < 0) throw new Refused();
      rest = rest.slice(end + 3);
      continue;
    }
    // DOCTYPE, ENTITY, CDATA and processing instructions.
    if (rest.startsWith("<!") || rest.startsWith("<?")) throw new Refused();
    if (rest[0] === "<") {
      const match = TAG_RE.exec(rest);
      if (!match) throw new Refused();
      rest = rest.slice(match[0].length);
      const [, closing, rawName, rawAttrs = "", selfClosing] = match;
      const lower = rawName!.toLowerCase();
      const local = lower.includes(":") ? lower.slice(lower.indexOf(":") + 1) : lower;
      if (FORBIDDEN_ELEMENTS.has(lower) || FORBIDDEN_ELEMENTS.has(local)) throw new Refused();

      if (closing) {
        const open = stack.pop();
        if (!open || open.name.toLowerCase() !== lower || rawAttrs.trim()) throw new Refused();
        if (open.kept) out.push(`</${ELEMENT_BY_LOWER.get(lower)}>`);
        if (!stack.length) rootClosed = true;
        continue;
      }

      if (rootClosed) throw new Refused();
      if (!stack.length && lower !== "svg") throw new Refused();
      if (++elements > MAX_ELEMENTS || stack.length >= MAX_DEPTH) throw new Refused();

      const name = ELEMENT_BY_LOWER.get(lower);
      // Attributes are checked even on dropped elements: an on* handler anywhere refuses the file.
      const attrs: string[] = [];
      let hasXmlns = false;
      for (const attr of rawAttrs.matchAll(ATTR_RE)) {
        const attrLower = attr[1]!.toLowerCase();
        const attrValue = attr[2] ?? attr[3] ?? "";
        if (attrLower.startsWith("on")) throw new Refused();
        const attrName = ATTRIBUTE_BY_LOWER.get(attrLower);
        if (!attrName) {
          // An unknown attribute is dropped, but never one that can point somewhere.
          if (/href$|^xml:base$|^src$/i.test(attrLower)) throw new Refused();
          continue;
        }
        if (!name) continue;
        const clean = cleanAttribute(name, attrName, attrValue);
        if (clean === null) continue;
        if (attrName === "xmlns") hasXmlns = true;
        attrs.push(` ${attrName}="${escapeAttr(clean)}"`);
      }

      const kept = Boolean(name) && !dropping();
      if (kept && name === "svg" && stack.length === 0 && !hasXmlns) attrs.unshift(` xmlns="${XMLNS_SVG}"`);
      if (kept) out.push(`<${name}${attrs.join("")}${selfClosing ? "/>" : ">"}`);
      if (selfClosing) {
        if (!stack.length) rootClosed = true;
      } else {
        stack.push({ name: rawName!, kept });
      }
      continue;
    }

    // Text up to the next tag.
    const next = rest.indexOf("<");
    const raw = next < 0 ? rest : rest.slice(0, next);
    rest = next < 0 ? "" : rest.slice(next);
    if (!stack.length) {
      if (raw.trim()) throw new Refused();
      continue;
    }
    const text = decode(raw);
    const parent = stack[stack.length - 1]!;
    if (!parent.kept || dropping()) continue;
    const parentName = ELEMENT_BY_LOWER.get(parent.name.toLowerCase())!;
    if (TEXT_ELEMENTS.has(parentName)) {
      if (parentName === "style" && !cssIsSafe(text)) throw new Refused();
      out.push(escapeText(text));
    } else if (text.trim()) {
      // Loose text only matters in text elements, which a logo here doesn't keep.
      continue;
    }
  }

  if (stack.length || !rootClosed) throw new Refused();
  return out.join("");
}
