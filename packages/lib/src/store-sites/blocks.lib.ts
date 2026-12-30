/**
 * My Blocks and store parts (ROADMAP.md F-119d, code-blocks design §6): the
 * types and the pure tree changes. Browser-safe; `blocks.server.ts` reads and
 * writes the drafts with them.
 *
 * - **My Blocks** are sections the seller saved (`saved_blocks`, type
 *   `section`). Using one is a copy with new ids (`instanceFromBlock`).
 * - **Store parts** are the header, the footer and the product card, each the
 *   store's original or the seller's code. The state is always read from the
 *   drafts themselves, never stored; the `original_*` rows only hold what
 *   "Back to original" puts back.
 */
import { themeFileOf, type ComponentNode, type PageContent, type SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { CODE_PART_PROP, chromeCodeNode, isCodePart, isTopBarRow } from "@workspace/store-sections/config";

/** Saved blocks one store may keep. */
export const MAX_SAVED_BLOCKS = 100;
export const MAX_BLOCK_NAME_LENGTH = 80;
/** One saved block, as JSON. */
export const MAX_BLOCK_BYTES = 200 * 1024;

/** `saved_blocks.block_type` of the parts "Back to original" puts back (one row per store and type). */
export const ORIGINAL_BLOCK_TYPES = ["original_header", "original_footer", "original_card"] as const;
export type OriginalBlockType = (typeof ORIGINAL_BLOCK_TYPES)[number];

export type ChromePartKey = "header" | "footer";

export type SavedBlock = {
  id: string;
  name: string;
  /** "code": a code section; "tree": a Drag & Drop one. */
  kind: "code" | "tree";
  /** The row's `updated_at`, as the database writes it: the version `updateSavedBlock` checks. */
  updatedAt: string;
  instance: SectionInstance;
};

export type StorePart<V> = {
  state: "original" | "code";
  /** The code element, or null for an original part. */
  nodeId: string | null;
  /** The code element's props (source, css, schema, settings, blocks), or null for an original part. */
  code: Record<string, unknown> | null;
  version: V;
};

export type StoreParts = {
  /** `version`: the store's `chrome_version` (one counter for both). */
  header: StorePart<number>;
  footer: StorePart<number>;
  /** `lists`: the product lists that draw the card; `version`: `cardVersion`, null for the original card. */
  product_card: StorePart<string | null> & { lists: number };
};

export type MakeId = () => string;
export type CodeProps = Record<string, unknown>;
/** What "Back to original" puts back into each product list, by the list's element id. */
export type CardOriginals = Record<string, ComponentNode[]>;

const encoder = new TextEncoder();
const bytes = (value: unknown) => (typeof value === "string" ? encoder.encode(value).length : 0);

export function jsonBytes(value: unknown): number {
  return bytes(JSON.stringify(value));
}

// ---------------------------------------------------------------------------
// My Blocks
// ---------------------------------------------------------------------------

export function blockKind(instance: Pick<SectionInstance, "componentTree">): SavedBlock["kind"] {
  return codeSectionNode(instance.componentTree) ? "code" : "tree";
}

/** A block name: one line, 1 to 80 characters; null when there is nothing left. */
export function cleanBlockName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\p{Cc}+/gu, " ").replace(/\s+/g, " ").trim();
  return name && name.length <= MAX_BLOCK_NAME_LENGTH ? name : null;
}

function withNewIds(node: ComponentNode, makeId: MakeId): ComponentNode {
  return { ...structuredClone(node), id: makeId(), children: node.children.map((child) => withNewIds(child, makeId)) };
}

/** A copy of a saved block to put on a page: new ids for the section and every element. */
export function instanceFromBlock(block: Pick<SavedBlock, "instance">, makeId: MakeId): SectionInstance {
  const { componentTree, ...rest } = block.instance;
  return { ...structuredClone(rest), id: makeId(), ...(componentTree && { componentTree: componentTree.map((node) => withNewIds(node, makeId)) }) };
}

// ---------------------------------------------------------------------------
// Code sections
// ---------------------------------------------------------------------------

const codeNode = (id: string, code: CodeProps): ComponentNode => ({ id, type: "code", props: structuredClone(code), children: [] });

/** `section → code` with no section padding: the code brings its own spacing. `bottom`: space under the code. */
function codeTree(code: CodeProps, makeId: MakeId, bottom = 0, look: ComponentNode["style"] = undefined): ComponentNode[] {
  return [
    {
      id: makeId(),
      type: "section",
      props: {},
      style: { ...look, paddingTop: 0, paddingBottom: bottom },
      breakpointStyles: { mobile: { paddingTop: 0, paddingBottom: bottom } },
      children: [codeNode(makeId(), code)],
    },
  ];
}

/** A new code section for a page. */
export function codeSection(code: CodeProps, makeId: MakeId): SectionInstance {
  return { id: makeId(), sectionId: "custom-section", version: 1, props: {}, componentTree: codeTree(code, makeId) };
}

/** The same tree with the props of element `id` replaced. */
function withNodeProps(nodes: readonly ComponentNode[], id: string, props: CodeProps): ComponentNode[] {
  return nodes.map((node) => (node.id === id ? { ...node, props: structuredClone(props) } : { ...node, children: withNodeProps(node.children, id, props) }));
}

/** A code section, or a header or footer that is all code, with new code in the same element; null for any other. */
export function withCodeProps(instance: SectionInstance, code: CodeProps): SectionInstance | null {
  const node = codeSectionNode(instance.componentTree) ?? chromeCodeNode(instance);
  return node ? { ...instance, componentTree: withNodeProps(instance.componentTree!, node.id, code) } : null;
}

// ---------------------------------------------------------------------------
// Header and footer
// ---------------------------------------------------------------------------

/** Page sections the seller moved above the header: they are not part of it, so they stay when it is replaced. */
function topBars(instance: SectionInstance | null): ComponentNode[] {
  const root = instance?.componentTree?.[0];
  if (root?.type !== "section") return [];
  const end = root.children.findIndex((child) => !isTopBarRow(child));
  return end < 0 ? root.children : root.children.slice(0, end);
}

/** The instance with `rows` as its moved-above-the-header rows, whatever it had. */
function withTopBars(instance: SectionInstance, rows: ComponentNode[]): SectionInstance {
  const [root, ...rest] = instance.componentTree ?? [];
  if (root?.type !== "section") return instance;
  const own = root.children.slice(topBars(instance).length);
  return { ...instance, componentTree: [{ ...root, children: [...rows, ...own] }, ...rest] };
}

/** The section's settings without its design, its library origin and its own CSS (a design with that isn't converted). */
function keptSettings(section: SectionInstance | null): Partial<SectionInstance> {
  if (!section) return {};
  const { componentTree: _tree, source: _source, libraryRef: _libraryRef, savedBlockRef: _savedBlockRef, slots: _slots, customCss: _customCss, ...settings } = section;
  return structuredClone(settings);
}

/** The colours of a footer's first element. */
function rootColours(section: SectionInstance | null): ComponentNode["style"] {
  const style = (section?.componentTree?.[0]?.style ?? {}) as Record<string, unknown>;
  return Object.fromEntries(["background", "gradient", "color"].filter((key) => style[key] !== undefined).map((key) => [key, style[key]]));
}

/** Space under a code footer, where the platform credit is drawn. */
const FOOTER_BOTTOM = 24;

/**
 * The header or footer with the seller's code in place of its design. Its id
 * and props stay (they hold the part's options, such as the phone bottom
 * navigation) and so do rows moved above the header; code that is already
 * there is replaced in the same element. `CODE_PART_PROP` says it is the
 * seller's own code, so the store draws nothing around it. `converted`: the
 * code is this very design (`chromeToCode`), so the section's own settings
 * (background, width…) stay, and the space under a footer's code, where the
 * credit is drawn, has the footer's own colours.
 */
export function chromeWithCode(part: ChromePartKey, current: SectionInstance | null, code: CodeProps, makeId: MakeId, converted = false): SectionInstance {
  const props = { ...structuredClone(current?.props), [CODE_PART_PROP]: true };
  if (current && chromeCodeNode(current)) return { ...withCodeProps(current, code)!, props };
  const next: SectionInstance = {
    ...(converted && keptSettings(current)),
    id: current?.id ?? makeId(),
    sectionId: "custom-section",
    version: 1,
    props,
    componentTree: codeTree(code, makeId, part === "footer" ? FOOTER_BOTTOM : 0, converted && part === "footer" ? rootColours(current) : undefined),
  };
  return part === "header" ? withTopBars(next, topBars(current)) : next;
}

/** Whether both draw the same code, whatever the settings filled into it. */
export function sameChromeCode(a: SectionInstance | null, b: SectionInstance | null): boolean {
  const [nodeA, nodeB] = [chromeCodeNode(a), chromeCodeNode(b)];
  if (!nodeA || !nodeB) return false;
  // One that draws a theme file is that file, whether its code is filled in or not.
  const [fileA, fileB] = [themeFileOf(nodeA), themeFileOf(nodeB)];
  if (fileA !== null || fileB !== null) return fileA === fileB;
  const [one, other] = [nodeA.props, nodeB.props];
  return ["source", "css", "schema"].every((key) => stableJson(one[key]) === stableJson(other[key]));
}

/**
 * Whether the header or footer is still the store's original: a Drag & Drop
 * one, or a Liquid theme's own, which is code too (`placeChrome`). `saved`: the
 * original kept so far; `template`: the part of the store's theme.
 */
export function isOriginalChrome(current: SectionInstance | null, saved: SectionInstance | null, template: SectionInstance | null): boolean {
  if (!chromeCodeNode(current)) return true;
  return saved ? sameChromeCode(current, saved) : chromeCodeNode(template) !== null;
}

/**
 * The original header or footer, keeping the options and the rows above the
 * header as they are now. A Liquid theme's own part keeps its mark: without it
 * the store would draw a second logo and menu around it.
 */
export function chromeFromOriginal(part: ChromePartKey, current: SectionInstance, original: SectionInstance): SectionInstance {
  const { [CODE_PART_PROP]: _own, ...options } = original.sectionId === current.sectionId ? current.props : original.props;
  const next = { ...original, props: isCodePart(original) ? { ...options, [CODE_PART_PROP]: true } : options };
  return part === "header" ? withTopBars(next, topBars(current)) : next;
}

// ---------------------------------------------------------------------------
// Product card
// ---------------------------------------------------------------------------

type CardPage = { isHome?: boolean; content: PageContent };

const isCodeCard = (list: ComponentNode) => list.children.length === 1 && list.children[0]!.type === "code";

function walk(nodes: readonly ComponentNode[] | undefined, visit: (node: ComponentNode) => void): void {
  for (const node of nodes ?? []) {
    visit(node);
    walk(node.children, visit);
  }
}

/** Every product list that has a card, in page order. An empty list draws nothing and is left alone. */
export function productLists(content: PageContent): ComponentNode[] {
  const out: ComponentNode[] = [];
  for (const section of content.sections) {
    walk(section.componentTree, (node) => {
      if (node.type === "productList" && node.children.length) out.push(node);
    });
  }
  return out;
}

const homeFirst = <T extends CardPage>(pages: readonly T[]): T[] => [...pages.filter((p) => p.isHome), ...pages.filter((p) => !p.isHome)];

/** The store's code product card (the first one, the home page first) and how many lists draw a card. */
export function findCodeCard(pages: readonly CardPage[]): { node: ComponentNode | null; lists: number } {
  const lists = homeFirst(pages).flatMap((page) => productLists(page.content));
  return { node: lists.find(isCodeCard)?.children[0] ?? null, lists: lists.length };
}

function mapLists(content: PageContent, change: (list: ComponentNode) => ComponentNode): PageContent {
  const visit = (nodes: ComponentNode[]): ComponentNode[] => {
    const next = nodes.map((node) => {
      if (node.type === "productList") return node.children.length ? change(node) : node;
      const children = visit(node.children);
      return children === node.children ? node : { ...node, children };
    });
    return next.some((node, i) => node !== nodes[i]) ? next : nodes;
  };
  const sections = content.sections.map((section) => {
    const tree = section.componentTree && visit(section.componentTree);
    return tree === section.componentTree ? section : { ...section, componentTree: tree };
  });
  return sections.some((section, i) => section !== content.sections[i]) ? { ...content, sections } : content;
}

/**
 * The page with the code card in every product list, and the cards it
 * replaced by list id. A list that already draws code keeps its element and
 * gives no original. The same content back when it has no product list.
 */
export function replaceCards(content: PageContent, code: CodeProps, makeId: MakeId): { content: PageContent; originals: CardOriginals } {
  const originals: CardOriginals = {};
  const next = mapLists(content, (list) => {
    if (isCodeCard(list)) return { ...list, children: [{ ...list.children[0]!, props: structuredClone(code) }] };
    originals[list.id] = list.children;
    return { ...list, children: [codeNode(makeId(), code)] };
  });
  return { content: next, originals };
}

/**
 * The page with its own cards back in every list that draws code. A list with
 * no saved original (added or copied later) gets `fallback` with new ids;
 * `missing` counts the lists left as code because there is none.
 */
export function restoreCards(content: PageContent, originals: CardOriginals, fallback: ComponentNode[] | null, makeId: MakeId): { content: PageContent; missing: number } {
  let missing = 0;
  const next = mapLists(content, (list) => {
    if (!isCodeCard(list)) return list;
    const own = Object.hasOwn(originals, list.id) ? originals[list.id] : undefined;
    if (own?.length) return { ...list, children: own };
    if (fallback?.length) return { ...list, children: fallback.map((node) => withNewIds(node, makeId)) };
    missing += 1;
    return list;
  });
  return { content: next, missing };
}

/** The original for lists that have none: the first list (home page first) that has one, else any saved one. */
export function fallbackCard(pages: readonly CardPage[], originals: CardOriginals): ComponentNode[] | null {
  for (const page of homeFirst(pages)) {
    for (const list of productLists(page.content)) {
      if (Object.hasOwn(originals, list.id) && originals[list.id]!.length) return originals[list.id]!;
    }
  }
  return Object.values(originals).find((nodes) => nodes.length) ?? null;
}

/** JSON with sorted keys: the database returns an object's keys in its own order. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item ?? null)).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).filter((key) => record[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * The product card's version. The card has copies on many pages and no row of
 * its own, so its version is a fingerprint of its code: it changes only when
 * the card does, not when a page around it is edited. Not a security hash.
 */
export function cardVersion(code: CodeProps): string {
  const text = stableJson(code);
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
    b ^= b >>> 13;
  }
  return `${(a >>> 0).toString(16).padStart(8, "0")}${(b >>> 0).toString(16).padStart(8, "0")}-${text.length.toString(36)}`;
}

/**
 * UTF-8 bytes of code and custom CSS in these sections, as the validator
 * counts them toward `MAX_PAGE_CODE_BYTES`. A draft save checks a page alone;
 * Publish adds the shared header and footer, so a change that writes code to
 * many places checks the sum here first.
 */
export function codeBytes(sections: readonly (SectionInstance | null)[]): number {
  let total = 0;
  for (const section of sections) {
    if (!section) continue;
    total += bytes(section.customCss);
    walk(section.componentTree, (node) => {
      total += bytes(node.customCss);
      if (node.type === "code") total += bytes(node.props.source) + bytes(node.props.css);
    });
  }
  return total;
}
