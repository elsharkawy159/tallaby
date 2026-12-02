/**
 * A small HTML tree for the page importer: parsed with htmlparser2 (the
 * cleaner's own parser), bounded while it is parsed, and written back as a
 * Liquid template. Text and attributes of the page never reach Liquid: their
 * braces are written as character references, so only `LiquidNode`,
 * `liquidAttrs` and `rawAttrs`, which the importer writes, are code.
 */
import { Parser } from "htmlparser2";
import { IMPORT_MAX_DEPTH, IMPORT_MAX_ELEMENTS } from "./types";
import { ImportLimitError, spend } from "./work";

export type TextNode = { kind: "text"; text: string; parent: El | null };
/** Liquid the importer wrote, printed as it is. */
export type LiquidNode = { kind: "liquid"; code: string; parent: El | null };
export type El = {
  kind: "el";
  tag: string;
  attrs: Map<string, string>;
  /** Attribute values written as Liquid (already escaped for a double-quoted attribute). */
  liquidAttrs: Map<string, string>;
  /** Liquid printed inside the tag, after the attributes. */
  rawAttrs: string;
  children: Node[];
  parent: El | null;
};
export type Node = El | TextNode | LiquidNode;


export function createEl(tag: string, attrs: Record<string, string> = {}, children: readonly Node[] = []): El {
  const el: El = { kind: "el", tag, attrs: new Map(Object.entries(attrs)), liquidAttrs: new Map(), rawAttrs: "", children: [], parent: null };
  for (const child of children) append(el, child);
  return el;
}
export const createText = (text: string): TextNode => ({ kind: "text", text, parent: null });
export const createLiquid = (code: string): LiquidNode => ({ kind: "liquid", code, parent: null });

export const isEl = (node: Node | null | undefined): node is El => node?.kind === "el";
export function childEls(el: El): El[] {
  spend(el.children.length >> 1);
  return el.children.filter(isEl);
}

export function append(parent: El, child: Node): void {
  child.parent = parent;
  parent.children.push(child);
}

const places = new WeakMap<Node, number>();

/** Where a node is among its parent's children, remembered: rows of thousands of siblings are asked one by one. */
export function indexInParent(node: Node): number {
  const siblings = node.parent?.children;
  if (!siblings) return -1;
  const known = places.get(node);
  if (known !== undefined && siblings[known] === node) return known;
  spend(siblings.length >> 2);
  const at = siblings.indexOf(node);
  places.set(node, at);
  return at;
}

/** The element right before it, past any text. */
export function elementBefore(el: El): El | null {
  const siblings = el.parent?.children ?? [];
  for (let i = indexInParent(el) - 1; i >= 0; i--) if (isEl(siblings[i])) return siblings[i] as El;
  return null;
}

export function remove(node: Node): void {
  const parent = node.parent;
  if (!parent) return;
  const at = indexInParent(node);
  if (at >= 0) parent.children.splice(at, 1);
  node.parent = null;
}

/** Puts `next` where `node` is. `node` may be one of them or inside one of them. */
export function replaceWith(node: Node, ...next: Node[]): void {
  const parent = node.parent;
  if (!parent) return;
  const marker = createText("");
  parent.children[parent.children.indexOf(node)] = marker;
  marker.parent = parent;
  node.parent = null;
  for (const n of next) remove(n);
  parent.children.splice(parent.children.indexOf(marker), 1, ...next);
  for (const n of next) n.parent = parent;
}

/** Puts `wrapper` where `nodes` (neighbours) are, with them inside it. */
export function wrap(nodes: readonly Node[], wrapper: El): void {
  const parent = nodes[0]?.parent;
  if (!parent) return;
  parent.children.splice(parent.children.indexOf(nodes[0]!), 0, wrapper);
  wrapper.parent = parent;
  for (const node of nodes) {
    remove(node);
    append(wrapper, node);
  }
}

export function setChildren(el: El, children: readonly Node[]): void {
  for (const child of el.children) child.parent = null;
  el.children = [];
  for (const child of children) append(el, child);
}

/** Every element under `root` in document order (not `root`), as a list, so the tree may change while it is read. */
export function elements(root: El): El[] {
  const out: El[] = [];
  const visit = (el: El) => {
    for (const child of el.children) {
      if (child.kind !== "el") continue;
      out.push(child);
      visit(child);
    }
  };
  visit(root);
  spend(out.length);
  return out;
}

export function textNodes(root: Node): TextNode[] {
  const out: TextNode[] = [];
  const visit = (node: Node) => {
    if (node.kind === "text") out.push(node);
    else if (node.kind === "el") node.children.forEach(visit);
  };
  visit(root);
  return out;
}

/** HTML white space (not the no-break space) as single spaces. */
export const collapse = (text: string): string => text.replace(/[ \t\n\r\f]+/g, " ");
export const isBlank = (text: string): boolean => !/[^ \t\n\r\f]/.test(text);

export const INLINE_TAGS = new Set([
  "a", "abbr", "b", "bdi", "bdo", "button", "cite", "code", "data", "del", "em", "font", "i", "img", "ins", "kbd", "label", "mark", "q", "s", "samp",
  "small", "span", "strike", "strong", "sub", "sup", "svg", "time", "tt", "u", "var",
]);

/** The visible text of a node with single spaces; stops after about `max` characters. */
export function textOf(node: Node, max = 5000): string {
  let out = "";
  // White space at the start of what is added next to some is dropped, so `max` counts what shows.
  const add = (text: string) => void (out += out === "" || out.endsWith(" ") ? text.replace(/^ /, "") : text);
  const visit = (n: Node) => {
    if (out.length > max || n.kind === "liquid") return;
    spend(1);
    if (n.kind === "text") {
      add(collapse(n.text.length > max + 4000 ? n.text.slice(0, max + 4000) : n.text));
      return;
    }
    if (n.tag === "script" || n.tag === "style") return;
    n.children.forEach(visit);
    if (!INLINE_TAGS.has(n.tag)) add(" ");
  };
  visit(node);
  return out.trim();
}

export function hasAncestor(node: Node, test: (el: El) => boolean): boolean {
  for (let at = node.parent; at; at = at.parent) {
    spend(1);
    if (test(at)) return true;
  }
  return false;
}

// --- Classes --------------------------------------------------------------------

/** Most classes of one element; a page with hundreds of utilities on one box is still under it. */
const MAX_CLASSES = 1000;

type Classes = { text: string; list: readonly string[]; set: ReadonlySet<string> };
const NO_CLASSES: Classes = { text: "", list: [], set: new Set() };
const split = new WeakMap<El, Classes>();

/** An element's classes, split once for as long as its attribute stays the same. */
function classesOf(el: El): Classes {
  const text = el.attrs.get("class");
  if (!text) return NO_CLASSES;
  const known = split.get(el);
  if (known?.text === text) return known;
  const list = text.split(/\s+/).filter(Boolean);
  spend(list.length * 4);
  if (list.length > MAX_CLASSES) throw new ImportLimitError("too_complex");
  const next = { text, list, set: new Set(list) };
  split.set(el, next);
  return next;
}

export const classList = (el: El): readonly string[] => classesOf(el).list;
export const hasClass = (el: El, name: string): boolean => classesOf(el).set.has(name);
export function setClasses(el: El, classes: readonly string[]): void {
  if (classes.length) el.attrs.set("class", [...new Set(classes)].join(" "));
  else el.attrs.delete("class");
}
export const addClass = (el: El, ...names: string[]): void => setClasses(el, [...classList(el), ...names]);
export function removeClass(el: El, test: (name: string) => boolean): void {
  const before = classList(el);
  const after = before.filter((name) => !test(name));
  if (after.length !== before.length) setClasses(el, after);
}
/** "class id" in lower case, for name patterns. */
export const hints = (el: El): string => `${(el.attrs.get("class") ?? "").slice(0, 500)} ${(el.attrs.get("id") ?? "").slice(0, 100)}`.toLowerCase();

// --- Parse ----------------------------------------------------------------------

export type ParsedPage = { root: El; htmlAttrs: Map<string, string>; bodyAttrs: Map<string, string>; title: string };

const PAGE_TAGS = new Set(["head", "html", "body"]);

/**
 * The page's elements in one root, with `<html>`, `<head>` and `<body>` taken
 * out (their attributes kept apart). Throws `ImportLimitError` as soon as the
 * page is over a limit, so a hostile one costs nothing more.
 */
export function parsePage(html: string): ParsedPage {
  const root = createEl("root");
  const htmlAttrs = new Map<string, string>();
  const bodyAttrs = new Map<string, string>();
  let at = root;
  let depth = 0;
  let count = 0;
  let title = "";
  const parser = new Parser(
    {
      onopentag(name, attribs) {
        if (PAGE_TAGS.has(name)) {
          const target = name === "html" ? htmlAttrs : name === "body" ? bodyAttrs : null;
          if (target) for (const [key, value] of Object.entries(attribs)) if (!target.has(key)) target.set(key, value);
          return;
        }
        if (++count > IMPORT_MAX_ELEMENTS) throw new ImportLimitError("too_many_elements", { max: IMPORT_MAX_ELEMENTS });
        if (++depth > IMPORT_MAX_DEPTH) throw new ImportLimitError("too_deep", { max: IMPORT_MAX_DEPTH });
        const el = createEl(name);
        // `data-tl-*` is ours to write: the page's own would come first in the tag and win.
        for (const [key, value] of Object.entries(attribs)) if (!key.startsWith("data-tl-")) el.attrs.set(key, value);
        append(at, el);
        at = el;
      },
      onclosetag(name) {
        if (PAGE_TAGS.has(name)) return;
        depth--;
        if (at.tag === "title" && !title && at.parent?.tag !== "svg") title = textOf(at, 300);
        if (at.parent) at = at.parent;
      },
      ontext(text) {
        const last = at.children[at.children.length - 1];
        if (last?.kind === "text") last.text += text;
        else append(at, createText(text));
      },
    },
    { decodeEntities: true },
  );
  parser.write(html);
  parser.end();
  return { root, htmlAttrs, bodyAttrs, title: title.slice(0, 200) };
}

/** Parses markup of ours (an icon's shapes). */
export function parseFragment(html: string): Node[] {
  const { root } = parsePage(html);
  const nodes = [...root.children];
  setChildren(root, []);
  return nodes;
}

export function clone<T extends Node>(node: T): T {
  if (node.kind !== "el") return { ...node, parent: null };
  const copy: El = { ...(node as El), attrs: new Map(node.attrs), liquidAttrs: new Map(node.liquidAttrs), children: [], parent: null };
  for (const child of (node as El).children) append(copy, clone(child));
  return copy as T;
}

// --- Write ----------------------------------------------------------------------

export const VOID_TAGS = new Set(["img", "br", "hr", "source", "input", "wbr", "area", "col", "embed", "link", "meta", "param", "track", "base"]);

const SVG_CASE: Record<string, string> = {
  viewbox: "viewBox",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  preserveaspectratio: "preserveAspectRatio",
};

/** Braces can't start Liquid, and ` on…=` (which the save-time check takes for a handler) stays text. */
const escapeCode = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\{/g, "&#123;")
    .replace(/\}/g, "&#125;")
    .replace(/(on[a-z]{1,40}\s{0,20})=/gi, "$1&#61;");

/** Text of the page, safe in the template: no tag, no Liquid. */
export function escapeText(text: string): string {
  return escapeCode(text).replace(/(javascript):/gi, '$1{{ ":" }}');
}
export function escapeAttr(text: string): string {
  return escapeCode(text).replace(/"/g, "&quot;").replace(/(javascript):/gi, "$1 ");
}

const ATTR_NAME = /^[a-z][a-z0-9_.-]{0,80}$/i;

export function serialize(nodes: readonly Node[]): string {
  const out: string[] = [];
  const write = (node: Node) => {
    if (node.kind === "text") {
      out.push(escapeText(node.text));
      return;
    }
    if (node.kind === "liquid") {
      out.push(node.code);
      return;
    }
    out.push(`<${node.tag}`);
    for (const [name, value] of node.attrs) {
      if (node.liquidAttrs.has(name) || !ATTR_NAME.test(name)) continue;
      const written = SVG_CASE[name] ?? name;
      out.push(value === "" && name !== "alt" ? ` ${written}` : ` ${written}="${escapeAttr(value)}"`);
    }
    for (const [name, code] of node.liquidAttrs) out.push(` ${name}="${code}"`);
    if (node.rawAttrs) out.push(` ${node.rawAttrs}`);
    out.push(">");
    if (VOID_TAGS.has(node.tag)) return;
    node.children.forEach(write);
    out.push(`</${node.tag}>`);
  };
  nodes.forEach(write);
  return out.join("");
}
