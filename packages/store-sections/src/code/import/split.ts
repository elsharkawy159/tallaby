/**
 * Cuts a page into sections (code-blocks design §4.3 and §4.4). Each section
 * keeps the look of the boxes around it: the page's body, and wrappers such as
 * `<div id="root">` or `<main>`, are copied around it without the parts that
 * only lay out the whole page.
 */
import { addClass, append, childEls, classList, clone, createEl, elements, hints, isBlank, textOf, type El, type Node } from "./dom";
import { PAGE_CLASS } from "./css";
import type { Page } from "./page";
import { IMPORT_MAX_SECTIONS, type ImportedSectionKind } from "./types";
import { ImportLimitError } from "./work";

export type Piece = {
  kind: ImportedSectionKind;
  nodes: Node[];
  /** Wrappers between the body and the nodes, outermost first (the originals: copied without children). */
  chain: El[];
  /** True when the page has other sections, so page-wide layout doesn't apply to this one. */
  shared: boolean;
  /** Rem of space its wrapper put between it and the section before. */
  gap: number;
};

/** The body's and wrappers' own layout, undone in a section. */
export const WRAPPER_CSS = `
.tl-flow.tl-flow { display: block !important; min-height: 0 !important; height: auto !important; max-height: none !important; overflow: visible !important; margin-top: 0 !important; margin-bottom: 0 !important; padding-top: var(--tl-gap, 0px) !important; padding-bottom: 0 !important; }
`;

const SECTION_TAGS = new Set(["section", "header", "footer", "nav", "main", "article", "aside"]);

const hasPicture = (el: El) => elements(el).some((c) => c.tag === "img" || c.tag === "svg");
const isSignificant = (el: El) => textOf(el, 5) !== "" || hasPicture(el);

/** A box big enough to be a section of its own. */
const isBlockSection = (el: El): boolean =>
  SECTION_TAGS.has(el.tag) || (el.tag === "div" && (elements(el).some((c) => /^h[1-3]$/.test(c.tag)) || /section|hero|footer|banner|features|faq/.test(hints(el))));

/** `<main>`, `<div id="root">` and other boxes around the sections, not a section themselves. */
function isWrapper(page: Page, el: El, alone: boolean): boolean {
  if (el.tag !== "main" && el.tag !== "div" && !(el.tag === "article" && alone)) return false;
  const children = childEls(el).filter(isSignificant);
  if (el.children.some((c) => c.kind === "text" && !isBlank(c.text))) return false;
  const style = page.styles.read(el);
  const display = style.get("display")?.value ?? "";
  if (/grid/.test(display) || (/flex/.test(display) && style.get("flex-direction")?.value !== "column")) return false;
  const real = children.filter((c) => SECTION_TAGS.has(c.tag)).length;
  if (children.length === 1) return !SECTION_TAGS.has(children[0]!.tag) ? isWrapper(page, children[0]!, true) : el.tag === "main" || /root|app|page|wrapper|site/.test(hints(el));
  if (real >= 2) return true;
  if (!alone && el.tag !== "main" && !/(?:^|[\s_-])(?:root|app|page|wrapper|site|main|content)(?:$|[\s_-])/.test(hints(el))) return false;
  return children.filter(isBlockSection).length >= 2 && children.length <= 40;
}

function gapOf(el: El): number {
  for (const name of classList(el)) {
    const match = /^(?:space-y|gap|gap-y)-(\d{1,3}(?:\.5)?)$/.exec(name);
    if (match) return Number(match[1]) / 4;
  }
  return 0;
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function kindOf(page: Page, el: El, index: number): ImportedSectionKind {
  const names = hints(el);
  if (el.tag === "footer" || (el.tag !== "section" && /(?:^|[\s_-])(?:site-?)?footer(?:$|[\s_-])/.test(names))) return "footer";
  const bar = el.tag === "header" || el.tag === "nav" || (el.tag === "div" && index < 3 && /(?:^|[\s_-])(?:nav|navbar|header|topbar|site-header)(?:$|[\s_-])/.test(names));
  if (!bar) return "section";
  // `<header class="hero">`: a first section, not the store's header.
  const inside = elements(el);
  const title = inside.find((c) => c.tag === "h1" || c.tag === "h2");
  const paragraph = inside.find((c) => c.tag === "p" && words(textOf(c, 300)) >= 6);
  return (title && words(textOf(title, 200)) >= 3) || paragraph ? "section" : "header";
}

/** Too little to be a section: a divider, a wave, a floating button. */
function isTiny(page: Page, el: El): boolean {
  const position = page.styles.read(el).get("position")?.value;
  if (position === "fixed" && !elements(el).some((c) => /^h[1-3]$/.test(c.tag))) return true;
  const text = textOf(el, 60);
  if (SECTION_TAGS.has(el.tag) && text) return false;
  return text.length < 40 && !elements(el).some((c) => /^(?:h[1-6]|img|button|ul|a)$/.test(c.tag)) && !/^(?:a|img|button|h[1-6])$/.test(el.tag);
}

export function splitPage(page: Page): Piece[] {
  const pieces: Piece[] = [];
  const visit = (parent: El, chain: El[], gap: number) => {
    const children = childEls(parent).filter(isSignificantOrDrawn);
    const alone = children.filter(isSignificant).length === 1;
    children.forEach((el) => {
      if (isWrapper(page, el, alone) && chain.length < 5) {
        visit(el, [...chain, el], gapOf(el));
        return;
      }
      const previous = pieces[pieces.length - 1];
      const kind = kindOf(page, el, pieces.length);
      if (previous && kind === "section" && isTiny(page, el)) {
        // Not to the header or footer, which start unticked.
        let last = pieces.length - 1;
        while (last > 0 && pieces[last]!.kind !== "section") last--;
        const target = pieces[last]!.kind === "section" ? pieces[last]! : previous;
        if (target.chain.length === chain.length && target.chain.every((c, i) => c === chain[i])) {
          target.nodes.push(el);
          return;
        }
      }
      pieces.push({ kind, nodes: [el], chain, shared: true, gap: previous && previous.chain[previous.chain.length - 1] === chain[chain.length - 1] && chain.length ? gap : 0 });
    });
  };
  visit(page.root, [], 0);
  // A leading scrap (an empty bar, a blurred circle) belongs to what follows.
  if (pieces.length > 1 && pieces[0]!.kind === "section" && pieces[0]!.nodes.every((n) => n.kind === "el" && isTiny(page, n) && !textOf(n, 5))) {
    const [first, second] = pieces as [Piece, Piece];
    second.nodes.unshift(...first.nodes);
    pieces.shift();
  }
  // A page that is one section keeps its own layout (a centred "coming soon").
  if (pieces.length === 1) pieces[0]!.shared = false;
  if (pieces.length > IMPORT_MAX_SECTIONS) throw new ImportLimitError("too_many_sections", { max: IMPORT_MAX_SECTIONS });
  return pieces;
}

const isSignificantOrDrawn = (el: El): boolean => isSignificant(el) || el.attrs.has("class") || el.attrs.has("style") || el.tag === "hr";

/** A copy of the piece inside copies of its wrappers; the original page is left alone. */
export function buildPiece(page: Page, piece: Piece, dir: string): El {
  const outer = createEl("div", { class: [PAGE_CLASS, ...classList(page.root)].join(" "), dir });
  for (const [name, value] of page.root.attrs) if (name !== "class" && name !== "dir") outer.attrs.set(name, value);
  let at = outer;
  if (piece.shared) addClass(outer, "tl-flow");
  piece.chain.forEach((wrapper, i) => {
    const copy = createEl("div", Object.fromEntries(wrapper.attrs));
    copy.attrs.delete("id");
    if (wrapper.tag === "main") addClass(copy, "tl-was-main");
    if (piece.shared) addClass(copy, "tl-flow");
    if (piece.gap && i === piece.chain.length - 1) copy.attrs.set("style", `${copy.attrs.get("style") ? `${copy.attrs.get("style")}; ` : ""}--tl-gap: ${piece.gap}rem`);
    append(at, copy);
    at = copy;
  });
  for (const node of piece.nodes) append(at, clone(node));
  return outer;
}

/** Two halves of a section that is too big for one, or null when its box can't be cut. */
export function halve(page: Page, piece: Piece): [Piece, Piece] | null {
  let nodes = piece.nodes;
  let chain = piece.chain;
  while (nodes.length === 1) {
    const only = nodes[0]!;
    if (only.kind !== "el" || chain.length > 8) return null;
    const display = page.styles.read(only).get("display")?.value ?? "";
    if (/grid|flex/.test(display) || !/^(?:div|section|main|article|header|footer)$/.test(only.tag)) return null;
    chain = [...chain, only];
    nodes = only.children.filter((c) => c.kind === "el" || !isBlank(c.kind === "text" ? c.text : "x"));
  }
  if (nodes.length < 2) return null;
  const at = Math.ceil(nodes.length / 2);
  return [
    { ...piece, nodes: nodes.slice(0, at), chain, shared: true },
    { ...piece, nodes: nodes.slice(at), chain, shared: true, gap: 0 },
  ];
}
