/**
 * The page's CSS as a flat, ordered list of rules the importer can match,
 * split per section and write back in the form `scope-css.ts` keeps: no
 * `@layer`, nesting, `@container`, `@property`, escapes in values or ids in
 * selectors (the cleaner prefixes ids, so `#x` becomes a class here).
 *
 * The input is untrusted: every scan is linear, length, nesting and the number
 * of rules are bounded, and what can still multiply (nested selectors, values
 * put in place of variables) counts towards the page's work (`work.ts`).
 */
import postcss, { CssSyntaxError, type AtRule, type ChildNode, type Container, type Root } from "postcss";
import selectorParser from "postcss-selector-parser";
import { isSafeStyleString } from "../../config/sanitize";
import { STORE_FONTS } from "../../core/fonts";
import { ImportLimitError, spend } from "./work";

/** The class of the wrapper that stands for `<html>` and `<body>` in every section. */
export const PAGE_CLASS = "tl-page";

const MAX_NESTING = 40;
const MAX_RULES = 12_000;
/** Blocks of any kind, counted before the sheet is parsed at all. */
const MAX_BLOCKS = 20_000;
/** Characters of the rules one section keeps. Far over what a section may hold (32 KB), so it only stops values that multiply. */
const MAX_KEPT = 1_000_000;
const MAX_SELECTOR = 1000;
const MAX_VALUE = 8192;

export type Decl = { prop: string; value: string; important: boolean };
export type Keyframes = { name: string; steps: { selector: string; decls: Decl[] }[] };
export type CssRule = {
  /** `@media …` and `@supports …` around it, outermost first. */
  at: string[];
  selectors: Sel[];
  decls: Decl[];
};

/** What happened while reading; the notes of the page come from it. */
export type CssStats = {
  /** Things a section can't hold. */
  removed: number;
  /** A syntax error cut the sheet. */
  broken: boolean;
  /** `url()` that can't be loaded from a store. */
  images: number;
  /** Families of `@font-face` rules. */
  fonts: Set<string>;
  /** Stylesheets of `@import`. */
  imports: string[];
};
export const newStats = (): CssStats => ({ removed: 0, broken: false, images: 0, fonts: new Set(), imports: [] });

export type Sheet = {
  rules: CssRule[];
  keyframes: Map<string, Keyframes>;
  /** `@property` names and initial values. */
  properties: Map<string, string>;
  /** Pixels of one rem on the page (`html { font-size: 62.5% }` → 10). */
  rem: number;
};
const newSheet = (): Sheet => ({ rules: [], keyframes: new Map(), properties: new Map(), rem: 16 });

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

/** Splits at top-level `separator`s, honouring quotes, brackets and escapes. */
export function splitTop(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "\\") i++;
    else if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (ch === separator && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** `url(…)` targets rewritten by `fn`; null removes the value (a url() that never closes). Linear. */
function replaceUrls(value: string, fn: (url: string) => string | null): string | null {
  const lower = value.toLowerCase();
  let out = "";
  let at = 0;
  for (;;) {
    const open = lower.indexOf("url(", at);
    if (open < 0) return out + value.slice(at);
    out += value.slice(at, open);
    let i = open + 4;
    while (value[i] === " ") i++;
    const quote = value[i] === '"' || value[i] === "'" ? value[i]! : "";
    const end = quote ? value.indexOf(quote, i + 1) : value.indexOf(")", i);
    if (end < 0) return null;
    const close = quote ? value.indexOf(")", end) : end;
    if (close < 0) return null;
    const next = fn(value.slice(quote ? i + 1 : i, end).trim());
    if (next === null) return null;
    out += next;
    at = close + 1;
  }
}

/** A picture address a store page can load: https (http is upgraded). Null for data:, relative and other ones. */
export function usableImageUrl(url: string): string | null {
  const v = url.trim();
  const full = v.startsWith("//") ? `https:${v}` : v.replace(/^http:/i, "https:");
  return /^https:\/\/[a-z0-9][^\s"'()<>\\{}]{2,2000}$/i.test(full) ? full : null;
}

/** CSS escapes as the characters they stand for (`"\2713"` → `"✓"`); null when one can't be written plainly. */
function decodeEscapes(value: string): string | null {
  if (!value.includes("\\")) return value;
  const decoded = value.replace(/\\(?:([0-9a-f]{1,6})[ \t\n]?|([^\n]))/gi, (_m, hex?: string, ch?: string) => {
    if (!hex) return ch ?? "";
    const code = parseInt(hex, 16);
    return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\ufffd" : String.fromCodePoint(code);
  });
  // A decoded quote or backslash would end the string it is in.
  const quotes = (text: string) => (text.match(/["']/g) ?? []).length;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u0008\u000a-\u001f]/.test(decoded) || quotes(decoded) !== quotes(value)) return null;
  return decoded;
}

const FONT_VARS = new Map(STORE_FONTS.map((font) => [font.name.toLowerCase(), font.cssVar]));
export const isStoreFont = (name: string): boolean => FONT_VARS.has(name.trim().toLowerCase());

const unquote = (text: string) => text.trim().replace(/^["']|["']$/g, "");

/** Fonts the storefront loads, through its own variable: `'Cairo', sans-serif` → `var(--font-sf-cairo, 'Cairo'), sans-serif`. */
function useStoreFonts(value: string): string {
  if (value.includes("var(")) return value;
  return splitTop(value, ",")
    .map((part) => {
      const whole = FONT_VARS.get(unquote(part).toLowerCase());
      if (whole) return ` var(${whole}, ${part.trim()})`;
      // The family at the end of a `font` shorthand: `700 1rem/1.5 "Inter"`.
      const tail = /^(.{0,80}[\s\d])((["'])([^"']{2,40})\3|[A-Za-z]+)\s*$/.exec(part);
      const cssVar = tail && FONT_VARS.get((tail[4] ?? tail[2]!).toLowerCase());
      return cssVar ? `${tail[1]}var(${cssVar}, ${tail[2]})` : part;
    })
    .join(",")
    .trim();
}

const PROPERTY = /^(?:--[A-Za-z0-9_-]{1,120}|-?[A-Za-z][A-Za-z0-9-]{0,80})$/;
const IMAGE_PROPERTY = /^(?:background|background-image|--.*|(?:-webkit-)?mask(?:-image)?|border-image(?:-source)?)$/;

/** One declaration as a section may hold it, or null. */
export function cleanDecl(prop: string, raw: string, important: boolean, stats: CssStats): Decl | null {
  // Old browser hacks (`*zoom`, `_height`, `filter: progid…`) never mattered; the store scrolls smoothly itself. `javascript: red` reads as an address to the cleaner.
  if (!PROPERTY.test(prop) || /progid:/i.test(raw.slice(0, 200)) || /(?:behavior|javascript|vbscript)$/i.test(prop)) return null;
  const name = prop.startsWith("--") ? prop : prop.toLowerCase();
  if (raw.length > MAX_VALUE) {
    if (/url\(/i.test(raw.slice(0, 200))) stats.images++;
    else stats.removed++;
    return null;
  }
  let value: string | null = decodeEscapes(raw.replace(/\s+/g, " ").trim());
  if (value !== null && /url\(/i.test(value)) {
    value = replaceUrls(value, (url) => {
      const usable = usableImageUrl(url);
      if (usable) return `url("${usable}")`;
      stats.images++;
      return IMAGE_PROPERTY.test(name) ? "none" : null;
    });
    if (value === null) return null;
  }
  if (value !== null && /[<>]/.test(value)) value = value.replace(/>/g, "›").replace(/</g, "‹");
  if (name === "font-family" || name === "font" || /^--[\w-]*font/.test(name)) value = value && useStoreFonts(value);
  if (value === null || (value === "" && !name.startsWith("--")) || /[{}]/.test(value) || !isSafeStyleString(value)) {
    stats.removed++;
    return null;
  }
  return { prop: name, value, important };
}

/** Declarations of an inline `style`. */
export function parseInlineStyle(style: string, stats: CssStats): Decl[] {
  if (style.length > MAX_VALUE * 2) {
    stats.removed++;
    return [];
  }
  const out: Decl[] = [];
  for (const part of splitTop(style.replace(/\/\*[^*]{0,500}\*\//g, ""), ";")) {
    const colon = part.indexOf(":");
    if (colon <= 0) continue;
    const important = /\s*!\s*important\s*$/i.exec(part.slice(-30));
    const value = part.slice(colon + 1, important ? part.length - important[0].length : undefined);
    const decl = cleanDecl(part.slice(0, colon).trim(), value, Boolean(important), stats);
    if (decl) out.push(decl);
  }
  return out;
}

export const printDecl = (decl: Decl): string => `${decl.prop}: ${decl.value}${decl.important ? " !important" : ""}`;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

export type Compound = {
  tag: string | null;
  classes: string[];
  ids: string[];
  attrs: { name: string; operator?: string; value?: string }[];
  /** `:is()` and `:where()` (one of them) and `:not()` (none of them). */
  nested: { not: boolean; list: Sel[] }[];
  /** `:hover`, `:focus`…: true only while the visitor does something. (`:checked` is never true: a section has no inputs.) */
  dynamic: boolean;
  /** Another pseudo-class (`:first-child`…): the importer can't tell. */
  unknown: boolean;
  pseudoElement: boolean;
};
export type Sel = {
  ast: selectorParser.Selector;
  compounds: Compound[];
  combinators: string[];
  specificity: number;
  /** A plain `:root`, where the variables are. */
  root: boolean;
};

const DYNAMIC = new Set([":hover", ":focus", ":focus-within", ":focus-visible", ":active", ":target", ":popover-open", ":visited"]);
const PSEUDO_ELEMENTS = new Set([":before", ":after", ":first-letter", ":first-line"]);

function newCompound(): Compound {
  return { tag: null, classes: [], ids: [], attrs: [], nested: [], dynamic: false, unknown: false, pseudoElement: false };
}

function readSelector(ast: selectorParser.Selector): Sel {
  const compounds = [newCompound()];
  const combinators: string[] = [];
  let specificity = 0;
  for (const node of ast.nodes) {
    const at = compounds[compounds.length - 1]!;
    switch (node.type) {
      case "combinator":
        combinators.push(node.value.trim() || " ");
        compounds.push(newCompound());
        break;
      case "tag":
        at.tag = node.value.toLowerCase();
        specificity += 1;
        break;
      case "class":
        at.classes.push(node.value);
        specificity += 1000;
        break;
      case "id":
        at.ids.push(node.value);
        specificity += 1_000_000;
        break;
      case "attribute":
        at.attrs.push({ name: node.attribute.toLowerCase(), operator: node.operator, value: node.value });
        specificity += 1000;
        break;
      case "pseudo": {
        const name = node.value.toLowerCase();
        if (node.nodes.length && (name === ":is" || name === ":where" || name === ":not" || name === ":-webkit-any" || name === ":matches")) {
          const list = node.nodes.map(readSelector);
          at.nested.push({ not: name === ":not", list });
          if (name !== ":where") specificity += Math.max(...list.map((s) => s.specificity));
        } else if (name.startsWith("::") || PSEUDO_ELEMENTS.has(name)) {
          at.pseudoElement = true;
          specificity += 1;
        } else {
          if (DYNAMIC.has(name)) at.dynamic = true;
          else if (name !== ":root") at.unknown = true;
          specificity += 1000;
        }
        break;
      }
      default:
    }
  }
  return { ast, compounds, combinators, specificity, root: ast.nodes.length === 1 && ast.nodes[0]!.type === "pseudo" && ast.nodes[0]!.value === ":root" };
}

const isCombinator = (node: selectorParser.Node) => node.type === "combinator";
const isRootTag = (node: selectorParser.Node) =>
  (node.type === "tag" && /^(?:html|body)$/i.test(node.value)) || (node.type === "pseudo" && node.value.toLowerCase() === ":root");

/**
 * `html`, `body` and `:root` in a selector become the section's page wrapper
 * (no specificity, as a page's own later rules expect). A plain `:root`, where
 * the variables are, stays: the scoper turns it into the section.
 */
function rewritePageRoot(ast: selectorParser.Selector): void {
  if (!ast.nodes.some(isRootTag)) return;
  if (ast.nodes.length === 1 && ast.nodes[0]!.type === "pseudo") return;
  // `html.dark body .x`: two elements of a page, one wrapper here.
  const compoundEnd = () => {
    const at = ast.nodes.findIndex(isCombinator);
    return at < 0 ? ast.nodes.length : at;
  };
  const end = compoundEnd();
  if (end < ast.nodes.length && ast.nodes.slice(0, end).some(isRootTag)) {
    const rest = ast.nodes.slice(end + 1);
    const nextEnd = rest.findIndex(isCombinator);
    if (rest.slice(0, nextEnd < 0 ? undefined : nextEnd).some(isRootTag)) ast.nodes[end]!.remove();
  }
  const last = compoundEnd();
  const compound = ast.nodes.slice(0, last);
  const roots = compound.filter(isRootTag);
  // A root tag further right (`.x body`) can't match anything.
  if (!roots.length) return;
  for (const node of roots) node.remove();
  const page = selectorParser().astSync(`:where(.${PAGE_CLASS})`).nodes[0]!.nodes[0]!;
  page.spaces.before = "";
  ast.prepend(page);
}

/** Reads a selector list, or null when it isn't valid (or longer or deeper than a real one). */
export function parseSelectors(text: string): Sel[] | null {
  let depth = 0;
  let deepest = 0;
  for (const ch of text) {
    if (ch === "(") deepest = Math.max(deepest, ++depth);
    else if (ch === ")") depth--;
  }
  if (text.length > MAX_SELECTOR || deepest > 8 || /<\/|<!--|[{}]/.test(text)) return null;
  spend(text.length * 100);
  try {
    return selectorParser().astSync(text).nodes.map((ast) => {
      rewritePageRoot(ast);
      return readSelector(ast);
    });
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Reading a stylesheet
// ---------------------------------------------------------------------------

function countBlocks(css: string): { blocks: number; depth: number } {
  let blocks = 0;
  let depth = 0;
  let max = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css.charCodeAt(i);
    if (c === 123) {
      blocks++;
      max = Math.max(max, ++depth);
    } else if (c === 125) depth = Math.max(0, depth - 1);
  }
  return { blocks, depth: max };
}

function offsetOf(css: string, error: CssSyntaxError): number {
  let at = 0;
  for (let line = 1; line < (error.line ?? 1); line++) {
    const next = css.indexOf("\n", at);
    if (next < 0) break;
    at = next + 1;
  }
  return Math.min(css.length, at + Math.max(0, (error.column ?? 1) - 1));
}

/** Parses as a browser would: what is left open is closed, and an error ends the sheet, not the page. */
export function parseStylesheet(input: string, stats: CssStats): Root {
  let css = input.replace(/<!--|-->/g, "");
  const { blocks, depth } = countBlocks(css);
  if (depth > MAX_NESTING) {
    stats.broken = true;
    return postcss.root();
  }
  if (blocks > MAX_BLOCKS) throw new ImportLimitError("too_complex");
  for (let tries = 0; tries < 8; tries++) {
    spend(css.length * 20);
    try {
      return postcss.parse(css);
    } catch (error) {
      if (!(error instanceof CssSyntaxError)) break;
      if (/unclosed block/i.test(error.reason)) css += "}";
      else if (/unclosed comment/i.test(error.reason)) css += "*/";
      else {
        stats.broken = true;
        const cut = css.lastIndexOf("}", Math.max(0, offsetOf(css, error) - 1));
        if (cut < 0) break;
        css = css.slice(0, cut + 1);
      }
    }
  }
  stats.broken = true;
  return postcss.root();
}

/** What `&` stands for in the rules inside `parents`, or null when it can't be written. */
function nestingParent(parents: readonly string[]): string | null {
  const parent = parents.length === 1 ? parents[0]! : parents.some((p) => p.includes("::")) ? null : `:is(${parents.join(", ")})`;
  return parent !== null && parent.length <= MAX_SELECTOR ? parent : null;
}

/** Puts a nested rule's selector together with its parent's, as a browser does for `&`. */
function joinNested(parent: string | null, child: string): string | null {
  if (parent === null) return null;
  spend(child.length + parent.length);
  let out = "";
  let found = false;
  let brackets = 0;
  for (let i = 0; i < child.length; i++) {
    const ch = child[i]!;
    if (ch === "\\") {
      out += ch + (child[++i] ?? "");
      continue;
    }
    if (ch === "[") brackets++;
    else if (ch === "]") brackets--;
    if (ch === "&" && brackets === 0) {
      found = true;
      out += parent;
    } else out += ch;
    if (out.length > MAX_SELECTOR) return null;
  }
  return found ? out.trim() : `${parent} ${child.trim()}`;
}

type Walk = {
  sheet: Sheet;
  stats: CssStats;
  layered: { rule: CssRule; layer: number }[];
  layers: string[];
  rules: number;
  /** Selector lists already read: many rules repeat theirs. */
  selectors: Map<string, Sel[] | null>;
};

const CONTAINER_SIZE = /^\s*(?:[\w-]{1,60}\s+)?(\(\s*(?:(?:min|max)-width\s*:|width\s*[<>]=?)[^()]{1,40}\))\s*$/;

function declsOf(nodes: readonly ChildNode[], stats: CssStats): Decl[] {
  const out: Decl[] = [];
  for (const node of nodes) {
    if (node.type !== "decl") continue;
    const decl = cleanDecl(node.prop, node.value, node.important === true, stats);
    if (decl) out.push(decl);
  }
  return out;
}

function readAtRule(node: AtRule, at: string[], parents: string[] | null, layer: number, walk: Walk): void {
  const { stats, sheet } = walk;
  const name = node.name.toLowerCase();
  const params = node.params.replace(/\s+/g, " ").trim();
  const inside = (nextAt: string[], nextLayer = layer) => readNodes(node, nextAt, parents, nextLayer, walk);
  switch (name) {
    case "media":
      if (/^print$/i.test(params)) return;
      inside(params && !/[<>]?\\|<\//.test(params) ? [...at, `@media ${params}`] : at);
      return;
    case "supports":
      inside([...at, `@supports ${params}`]);
      return;
    case "layer": {
      const names = params.split(",").map((n) => n.trim());
      for (const n of names) if (n && !walk.layers.includes(n) && walk.layers.length < 50) walk.layers.push(n);
      if (node.nodes) inside(at, names[0] ? Math.max(0, walk.layers.indexOf(names[0])) : walk.layers.length);
      return;
    }
    case "container": {
      const size = CONTAINER_SIZE.exec(params);
      if (size) inside([...at, `@media ${size[1]}`]);
      else stats.removed++;
      return;
    }
    case "keyframes": {
      if (!node.nodes || !/^-?[A-Za-z_][A-Za-z0-9_-]{0,80}$/.test(params)) return;
      const steps = node.nodes.flatMap((step) => (step.type === "rule" ? [{ selector: step.selector.replace(/\s+/g, " "), decls: declsOf(step.nodes, stats) }] : []));
      sheet.keyframes.set(params, { name: params, steps: steps.slice(0, 101) });
      return;
    }
    case "font-face":
      node.walkDecls(/^font-family$/i, (decl) => void stats.fonts.add(unquote(decl.value)));
      return;
    case "import":
      stats.imports.push(params.replace(/^url\(\s*/i, "").replace(/^["']/, "").replace(/["')].*$/, "").slice(0, 500));
      return;
    case "property": {
      const initial = node.nodes?.find((n) => n.type === "decl" && n.prop.toLowerCase() === "initial-value");
      sheet.properties.set(params, initial?.type === "decl" ? initial.value.trim() : "initial");
      return;
    }
    case "charset":
    case "page":
    case "starting-style":
    case "-webkit-keyframes":
    case "-moz-keyframes":
    case "-o-keyframes":
    case "view-transition":
    // Tailwind's own, in a page that doesn't load it: a browser skips them too.
    case "tailwind":
    case "apply":
    case "theme":
    case "config":
    case "plugin":
    case "source":
    case "utility":
    case "custom-variant":
      return;
    default:
      stats.removed++;
  }
}

function readNodes(container: Container<ChildNode>, at: string[], parents: string[] | null, layer: number, walk: Walk): void {
  let decls: Decl[] = [];
  let parent: string | null | undefined;
  const flush = () => {
    if (!decls.length || !parents) return;
    if (++walk.rules > MAX_RULES) throw new ImportLimitError("too_complex");
    const list = parents.join(", ");
    let selectors = walk.selectors.get(list);
    if (selectors === undefined) walk.selectors.set(list, (selectors = parseSelectors(list)));
    const size = !at.length && parents.some((p) => p === "html" || p === ":root") && decls.find((d) => d.prop === "font-size");
    const rem = size && /^([\d.]{1,6})(%|px)$/.exec(size.value);
    if (rem) walk.sheet.rem = rem[2] === "%" ? (16 * Number(rem[1])) / 100 : Number(rem[1]);
    if (selectors) walk.layered.push({ rule: { at, selectors, decls }, layer });
    else walk.stats.removed++;
    decls = [];
  };
  for (const node of container.nodes ?? []) {
    if (node.type === "decl") {
      if (!parents) continue;
      const decl = cleanDecl(node.prop, node.value, node.important === true, walk.stats);
      if (decl) decls.push(decl);
    } else if (node.type === "rule") {
      flush();
      const own = splitTop(node.selector.replace(/\s+/g, " "), ",").map((s) => s.trim()).filter(Boolean);
      if (parents && parent === undefined) parent = nestingParent(parents);
      const joined = parents ? own.map((child) => joinNested(parent!, child)) : own;
      const kept = joined.filter((s): s is string => s !== null);
      if (kept.length < joined.length) walk.stats.removed++;
      // One selector a browser doesn't know drops its whole rule; a page's own rules are checked one by one.
      if (kept.length) readNodes(node, at, kept, layer, walk);
    } else if (node.type === "atrule") {
      flush();
      readAtRule(node, at, parents, layer, walk);
    }
  }
  flush();
}

const UNLAYERED = 1000;

export function readStylesheet(css: string, stats: CssStats): Sheet {
  const sheet = newSheet();
  if (!css.trim()) return sheet;
  const walk: Walk = { sheet, stats, layered: [], layers: [], rules: 0, selectors: new Map() };
  readNodes(parseStylesheet(css, stats), [], null, UNLAYERED, walk);
  // Layers come before rules outside them, in the order they were first named.
  sheet.rules = walk.layered.sort((a, b) => a.layer - b.layer).map((entry) => entry.rule);
  return sheet;
}

export function joinSheets(...sheets: readonly Sheet[]): Sheet {
  const out = newSheet();
  for (const sheet of sheets) {
    for (const rule of sheet.rules) out.rules.push(rule);
    for (const [key, value] of sheet.keyframes) out.keyframes.set(key, value);
    for (const [key, value] of sheet.properties) out.properties.set(key, value);
    if (sheet.rem !== 16) out.rem = sheet.rem;
  }
  return out;
}

/** A page that sets `html { font-size: 62.5% }` counts its rems from there; a section counts from the store's 16px. */
export function applyRem(sheet: Sheet): number {
  const factor = sheet.rem / 16;
  if (!(factor > 0.3 && factor < 3) || Math.abs(factor - 1) < 0.001) return 1;
  const scale = (value: string) => scaleRems(value, factor);
  for (const rule of sheet.rules) for (const decl of rule.decls) decl.value = scale(decl.value);
  for (const frames of sheet.keyframes.values()) for (const step of frames.steps) for (const decl of step.decls) decl.value = scale(decl.value);
  return factor;
}

export function scaleRems(value: string, factor: number): string {
  if (factor === 1 || !value.includes("rem")) return value;
  return value.replace(/(^|[\s(,+*/-])(\d{0,6}\.?\d{1,6})rem\b/g, (_m, before: string, n: string) => `${before}${Number((Number(n) * factor).toFixed(4))}rem`);
}

// ---------------------------------------------------------------------------
// Writing a section's stylesheet
// ---------------------------------------------------------------------------

/** What a section's final markup has; a rule that needs more can't match. */
export type Used = { tags: Set<string>; classes: Set<string>; ids: Set<string> };

function couldMatch(sel: Sel, used: Used): boolean {
  spend(sel.compounds.length * 2);
  return sel.compounds.every(
    (c) =>
      (c.tag === null || used.tags.has(c.tag)) &&
      c.classes.every((name) => used.classes.has(name)) &&
      c.ids.every((id) => used.ids.has(id)) &&
      c.nested.every((n) => n.not || n.list.some((s) => couldMatch(s, used))),
  );
}

/** The class that stands for an id in CSS. */
export const idClass = (id: string): string => `tl-id-${id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60)}`;
/** The class of an element whose tag the importer changed, so `button { }` still styles it. */
export const wasClass = (tag: string): string => `tl-was-${tag}`;

export type Rewrites = {
  /** Old tag → the tags some of its elements have now. */
  renamed: ReadonlyMap<string, ReadonlySet<string>>;
  /** Classes of elements that became `<details>` → the class their "open" state had. */
  openStates: ReadonlyMap<string, string>;
};

const fragment = (text: string) => selectorParser().astSync(text).nodes[0]!.nodes.map((node) => {
  node.spaces.before = "";
  node.spaces.after = "";
  return node;
});

/** Most old tags a rule for the new one is kept away from: a page of hundreds of made-up tags would fill every selector. */
const MAX_FORMER = 20;

type Written = {
  selectors: WeakMap<selectorParser.Selector, string[]>;
  /** Tag → `:not(…)` of the elements that only got that tag here, or "". */
  former: Map<string, string>;
};
const written = new WeakMap<Rewrites, Written>();

/** The selector as the sections' markup needs it, read once per page. */
function writeSelector(source: selectorParser.Selector, rewrites: Rewrites): string[] {
  let known = written.get(rewrites);
  if (!known) written.set(rewrites, (known = { selectors: new WeakMap(), former: new Map() }));
  let out = known.selectors.get(source);
  if (!out) known.selectors.set(source, (out = rewriteSelector(source, rewrites, known.former)));
  return out;
}

function notFormer(tag: string, rewrites: Rewrites, known: Map<string, string>): string {
  let out = known.get(tag);
  if (out === undefined) {
    const former = [...rewrites.renamed].filter(([, next]) => next.has(tag)).map(([old]) => `.${wasClass(old)}`);
    known.set(tag, (out = former.length && former.length <= MAX_FORMER ? `:not(:where(${former.join(", ")}))` : ""));
  }
  return out;
}

/** One selector per tag its elements have now. */
function rewriteSelector(source: selectorParser.Selector, rewrites: Rewrites, knownFormer: Map<string, string>): string[] {
  spend(source.nodes.length * 500);
  const ast = source.clone({}) as selectorParser.Selector;
  ast.walk((node) => {
    if (node.type === "id") node.replaceWith(...fragment(`.${idClass(node.value)}`.repeat(3)));
  });
  if (rewrites.openStates.size) {
    // `.item.active` → `.item[open]`, compound by compound.
    let compound: selectorParser.ClassName[] = [];
    const finish = () => {
      const states = new Set(compound.map((n) => rewrites.openStates.get(n.value)).filter(Boolean));
      for (const node of compound) if (states.has(node.value)) node.replaceWith(...fragment("[open]"));
      compound = [];
    };
    for (const node of [...ast.nodes]) {
      if (node.type === "combinator") finish();
      else if (node.type === "class") compound.push(node);
    }
    finish();
  }
  // A tag rule of the page doesn't reach elements that only got that tag here.
  for (const node of [...ast.nodes]) {
    if (node.type !== "tag") continue;
    const tag = node.value.toLowerCase();
    const former = notFormer(tag, rewrites, knownFormer);
    if (former) ast.insertAfter(node, fragment(former)[0]!);
  }
  const variants: selectorParser.Selector[] = [ast];
  const tags: { path: number; tag: string }[] = [];
  ast.nodes.forEach((node, i) => {
    if (node.type === "tag" && rewrites.renamed.has(node.value.toLowerCase())) tags.push({ path: i, tag: node.value.toLowerCase() });
  });
  for (const { path, tag } of tags.slice(0, 2)) {
    for (const base of [...variants]) {
      for (const next of rewrites.renamed.get(tag)!) {
        const copy = base.clone({}) as selectorParser.Selector;
        (copy.nodes[path] as selectorParser.Tag).value = next;
        // `:where` keeps the specificity of the tag alone.
        copy.insertAfter(copy.nodes[path]!, fragment(`:where(.${wasClass(tag)})`)[0]!);
        variants.push(copy);
      }
    }
  }
  return variants.map((v) => String(v).replace(/\s+/g, " ").trim());
}

const VAR_NAME = /var\(\s*(--[A-Za-z0-9_-]{1,120})/g;
const varsIn = (value: string): string[] => (value.includes("var(") ? [...value.matchAll(VAR_NAME)].map((m) => m[1]!) : []);

/** `value` with each `var(--x)` replaced once, or null when it grows past what a value may be. */
function fillVariables(value: string, variables: ReadonlyMap<string, string>): string | null {
  let out = "";
  let at = 0;
  for (const match of value.matchAll(/var\(\s*(--[A-Za-z0-9_-]{1,120})\s*\)/g)) {
    out += value.slice(at, match.index) + (variables.get(match[1]!) ?? match[0]);
    at = match.index + match[0].length;
    if (out.length > MAX_VALUE) return null;
  }
  out += value.slice(at);
  return out.length > MAX_VALUE ? null : out;
}

/** `animation: var(--animate-x)` with the value in place: the scoper renames keyframes only where it sees their name. */
function inlineAnimation(value: string, variables: ReadonlyMap<string, string>): string {
  let out = value;
  for (let i = 0; i < 3 && out.includes("var("); i++) {
    const next = fillVariables(out, variables);
    if (next === null) return value;
    spend(next.length);
    out = next;
  }
  return out;
}

/** What every section reads of the page's whole sheet, found once: its `:root` variables and its animations. */
type SheetFacts = { variables: ReadonlyMap<string, string>; animations: Map<string, string> };
const facts = new WeakMap<Sheet, SheetFacts>();

function factsOf(sheet: Sheet): SheetFacts {
  let known = facts.get(sheet);
  if (!known) {
    const variables = new Map<string, string>();
    for (const rule of sheet.rules) {
      if (rule.at.length || !rule.selectors.some((s) => s.root)) continue;
      for (const decl of rule.decls) if (decl.prop.startsWith("--")) variables.set(decl.prop, decl.value);
    }
    facts.set(sheet, (known = { variables, animations: new Map() }));
  }
  return known;
}

/** Adds the variables that the values of `read` read, and what those read, each declaration once. */
function followVariables(read: Set<string>, customs: readonly Decl[]): void {
  const values = new Map<string, string[]>();
  for (const decl of customs) {
    const list = values.get(decl.prop);
    if (list) list.push(decl.value);
    else values.set(decl.prop, [decl.value]);
  }
  // A Set goes on to what is added while it is read.
  for (const name of read) for (const value of values.get(name) ?? []) for (const next of varsIn(value)) read.add(next);
}

export type SectionCssOptions = {
  used: Used;
  rewrites: Rewrites;
  /** Custom properties the section's inline styles read. */
  inlineVars: Iterable<string>;
  /** Leaves out the `@supports` copies of values every current browser has, and line breaks. */
  compact?: boolean;
};

const isWideGamutFallback = (rule: CssRule) => rule.at.some((at) => at.startsWith("@supports") && at.includes("color-mix"));

/**
 * The rules, variables and keyframes one section needs, as its stylesheet.
 * `sheet` is the page's final one: what it says once is remembered for the next section.
 */
export function sectionCss(sheet: Sheet, options: SectionCssOptions): string {
  const { used, rewrites } = options;
  let kept: { at: string[]; selector: string; decls: Decl[] }[] = [];
  const { variables, animations } = factsOf(sheet);
  const animation = (value: string) => {
    let out = animations.get(value);
    if (out === undefined) animations.set(value, (out = inlineAnimation(value, variables)));
    return out;
  };
  let size = 0;
  for (const rule of sheet.rules) {
    if (options.compact && isWideGamutFallback(rule)) continue;
    const matching = rule.selectors.filter((sel) => couldMatch(sel, used));
    if (!matching.length) continue;
    const selectors = [...new Set(matching.flatMap((sel) => writeSelector(sel.ast, rewrites)))].map((s) => s.replace(/^:host$/, ":root"));
    const decls = rule.decls.map((decl) =>
      /^(?:-webkit-)?animation(?:-name)?$/.test(decl.prop) ? { ...decl, value: animation(decl.value) } : decl,
    );
    const selector = [...new Set(selectors)].join(", ");
    kept.push({ at: rule.at, selector, decls });
    // Variables aren't counted: most of a page's are left out below.
    const before = size;
    size += selector.length;
    for (const decl of decls) if (!decl.prop.startsWith("--")) size += decl.prop.length + decl.value.length;
    spend(size - before);
    if (size > MAX_KEPT) throw new ImportLimitError("too_complex");
  }

  // Variables nothing reads are left out.
  const read = new Set<string>(options.inlineVars);
  for (const rule of kept) for (const decl of rule.decls) if (!decl.prop.startsWith("--")) varsIn(decl.value).forEach((v) => read.add(v));
  followVariables(read, kept.flatMap((rule) => rule.decls.filter((d) => d.prop.startsWith("--"))));
  kept = kept.flatMap((rule) => {
    const decls = rule.decls.filter((d) => !d.prop.startsWith("--") || read.has(d.prop));
    return decls.length ? [{ ...rule, decls }] : [];
  });

  // What `@property` gave every element (Tailwind's `--tw-*`), as plain defaults before every rule.
  const defaults = [...sheet.properties].filter(([name]) => read.has(name)).map(([name, value]) => ({ prop: name, value, important: false }));
  const perElement = defaults.filter((d) => d.prop.startsWith("--tw-"));
  const inherited = defaults.filter((d) => !d.prop.startsWith("--tw-"));
  if (perElement.length) kept.unshift({ at: [], selector: "*, ::before, ::after", decls: perElement });
  if (inherited.length) kept.unshift({ at: [], selector: ":root", decls: inherited });

  const animated = kept.flatMap((rule) => rule.decls.filter((d) => /animation/.test(d.prop)).map((d) => d.value)).join(" ");
  const names = new Set(animated.match(/[A-Za-z_-][A-Za-z0-9_-]*/g) ?? []);
  const frames = [...sheet.keyframes.values()].filter((k) => names.has(k.name));

  return print(kept, frames, options.compact === true);
}

function print(rules: readonly { at: string[]; selector: string; decls: Decl[] }[], frames: readonly Keyframes[], compact: boolean): string {
  const nl = compact ? "" : "\n";
  const out: string[] = [];
  const block = (indent: string, head: string, decls: readonly Decl[]) => {
    const pad = compact ? "" : `${indent}  `;
    const body = decls.map((d) => `${pad}${compact ? printDecl(d).replace(": ", ":") : printDecl(d)}`).join(`;${nl}`);
    out.push(`${compact ? "" : indent}${head}${compact ? "{" : " {\n"}${body}${compact ? "}" : `;\n${indent}}\n`}`);
  };
  let open: string[] = [];
  const close = (to: number) => {
    while (open.length > to) {
      open.pop();
      out.push(compact ? "}" : `${"  ".repeat(open.length)}}\n`);
    }
  };
  for (const rule of rules) {
    let shared = 0;
    while (shared < open.length && shared < rule.at.length && open[shared] === rule.at[shared]) shared++;
    close(shared);
    for (const at of rule.at.slice(shared)) {
      out.push(compact ? `${at}{` : `${"  ".repeat(open.length)}${at} {\n`);
      open.push(at);
    }
    block("  ".repeat(open.length), rule.selector, rule.decls);
  }
  close(0);
  for (const k of frames) {
    out.push(compact ? `@keyframes ${k.name}{` : `@keyframes ${k.name} {\n`);
    for (const step of k.steps) if (step.decls.length) block("  ", step.selector, step.decls);
    out.push(compact ? "}" : "}\n");
  }
  // `{%` in a stylesheet could only be a template tag closing it early; CSS never needs it.
  return out.join("").replace(/\{%/g, "{ %").trim();
}
