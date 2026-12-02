/**
 * The Code Editor's file list and what can be done with each file (ROADMAP
 * F-119f, code-blocks design §7.2). Pure: rows come from `siteFiles`, in its
 * order, which is the order on the page.
 */
import { chromeCodeNode } from "@workspace/store-sections/config";
import { findCodeCard } from "@workspace/lib/store-sites/blocks";
import { parseFileId, type SiteDraft, type SiteFile } from "@workspace/lib/store-sites/site-files";
import type { IdePart, IdePartState } from "./ide-adapter.types";

export type TreeRow = {
  id: string;
  /** The file name; the original product card has no file, only a name. */
  name: string;
  file: SiteFile | null;
  hidden: boolean;
  /** Header, footer and product card only. */
  part?: { key: IdePart; state: IdePartState };
  /** Page sections only: its place on the page. */
  place?: { pageId: string; sectionId: string; index: number; count: number };
  blockId?: string;
};
export type TreeFolder = {
  key: string;
  /** "theme", "parts", "blocks" or "pages/<page>". */
  path: string;
  /** Page folders only. */
  pageId?: string;
  rows: TreeRow[];
};

const PARTS: IdePart[] = ["header", "footer", "card"];
const PART_NAMES: Record<IdePart, string> = { header: "header", footer: "footer", card: "product-card" };

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const dirName = (path: string) => path.slice(0, path.lastIndexOf("/"));

export function partState(draft: SiteDraft, part: IdePart): IdePartState {
  const code = part === "card" ? findCodeCard(draft.pages).node : chromeCodeNode(draft[part]);
  return code ? "code" : "original";
}

export function siteTree(draft: SiteDraft, files: readonly SiteFile[]): TreeFolder[] {
  const byId = new Map(files.map((file) => [file.id, file]));
  const row = (file: SiteFile): TreeRow => ({ id: file.id, name: baseName(file.path), file, hidden: file.hidden === true });

  const theme = byId.get("theme");
  const folders: TreeFolder[] = theme ? [{ key: "theme", path: "theme", rows: [row(theme)] }] : [];

  folders.push({
    key: "parts",
    path: "parts",
    rows: PARTS.map((key) => {
      const file = byId.get(key) ?? null;
      return { id: key, name: file ? baseName(file.path) : PART_NAMES[key], file, hidden: false, part: { key, state: partState(draft, key) } };
    }),
  });

  for (const page of draft.pages) {
    const own = files.flatMap((file) => {
      const ref = parseFileId(file.id);
      return ref?.type === "page" && ref.pageId === page.id ? [{ file, sectionId: ref.sectionId }] : [];
    });
    folders.push({
      key: `page:${page.id}`,
      // An empty page has no file to take its folder from.
      path: own[0] ? dirName(own[0].file.path) : `pages/${page.isHome ? "home" : page.slug}`,
      pageId: page.id,
      rows: own.map(({ file, sectionId }, index) => ({ ...row(file), place: { pageId: page.id, sectionId, index, count: own.length } })),
    });
  }

  const blocks = files.flatMap((file) => {
    const ref = parseFileId(file.id);
    return ref?.type === "block" ? [{ ...row(file), blockId: ref.blockId }] : [];
  });
  if (blocks.length) folders.push({ key: "blocks", path: "blocks", rows: blocks });
  return folders;
}

/**
 * Where a long file name may be cut: from here on it always shows, because the
 * sections of one template start with the same words and differ at the end.
 * A short name's own length (nothing is cut).
 */
export function nameCut(name: string): number {
  if (name.length <= 26) return name.length;
  for (let at = name.length - 19; at < name.length - 8; at++) if (name[at - 1] === "-") return at;
  return name.length - 14;
}

export const findRow = (folders: readonly TreeFolder[], id: string | null): TreeRow | null =>
  (id !== null && folders.flatMap((f) => f.rows).find((r) => r.id === id)) || null;

/** Every action of a file's menu, in the order it shows them. */
export const FILE_ACTIONS = ["convertToCode", "replaceWithCode", "backToOriginal", "newBelow", "duplicate", "rename", "moveUp", "moveDown", "hide", "show", "delete"] as const;
export type FileAction = (typeof FILE_ACTIONS)[number];
/** A separator goes before each of these when something is above it. */
export const ACTION_GROUP_STARTS: ReadonlySet<FileAction> = new Set<FileAction>(["newBelow", "moveUp", "delete"]);

/** What this file's menu offers, in order. The theme has no menu. */
export function fileActions(row: TreeRow): FileAction[] {
  const offered = new Set<FileAction>();
  if (row.part?.state === "code") offered.add("backToOriginal");
  else if (row.part) {
    offered.add("replaceWithCode");
    // The original product card has no file to convert; a store with no header or footer has none either.
    if (row.part.key !== "card" && row.file) offered.add("convertToCode");
  } else if (row.place) {
    if (row.file?.kind === "json") offered.add("convertToCode").add("replaceWithCode");
    offered.add("newBelow").add("duplicate").add("rename").add(row.hidden ? "show" : "hide").add("delete");
    if (row.place.index > 0) offered.add("moveUp");
    if (row.place.index < row.place.count - 1) offered.add("moveDown");
  } else if (row.blockId) offered.add("rename").add("delete");
  return FILE_ACTIONS.filter((action) => offered.has(action));
}
