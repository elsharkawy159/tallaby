/**
 * The Code Editor's file list and what can be done with each file (ROADMAP
 * F-119f, code-blocks design §7.2; folders: F-119j). Pure.
 */
import { CHROME_PARTS, chromeCodeNode, chromeFromFile, namesChromeFile } from "@workspace/store-sections/config";
import { findCodeCard } from "@workspace/lib/store-sites/blocks";
import { THEME_FILE_IDS, blockFileId, pageFileId, sectionFileId, snippetFileId, type SiteDraft, type SiteDraftPage, type SiteFile } from "@workspace/lib/store-sites/site-files";
import type { IdePart, IdePartState, ThemeFileType } from "./ide-adapter.types";
import { templateFileId } from "./ide-paths.lib";

export type TreeRow = {
  id: string;
  /** The file name; the original product card has no file, only a name. */
  name: string;
  file: SiteFile | null;
  hidden: boolean;
  /** Header, footer and product card only; not a header or footer drawn from the theme's file, which is edited there. */
  part?: { key: IdePart; state: IdePartState };
  /** Page sections only: its place on the page. */
  place?: { pageId: string; sectionId: string; index: number; count: number };
  /** `templates/` only: the page whose sections it lists. */
  page?: TreePage;
  blockId?: string;
  /** A shared section or snippet of the theme that can be copied, renamed and deleted. */
  shared?: { type: ThemeFileType; name: string };
};
export type TreePage = Pick<SiteDraftPage, "id" | "slug" | "isHome" | "kind">;
/** `path`: one of `ide-paths.lib.ts`'s folders. */
export type TreeFolder = { path: string; rows: TreeRow[] };

const PARTS: IdePart[] = ["header", "footer", "card"];
const PART_NAMES: Record<IdePart, string> = { header: "header.liquid", footer: "footer.liquid", card: "product-card.liquid" };

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function partState(draft: SiteDraft, part: IdePart): IdePartState {
  const code = part === "card" ? findCodeCard(draft.pages).node : chromeCodeNode(draft[part]);
  return code ? "code" : "original";
}

const byName = (a: TreeRow, b: TreeRow) => a.name.localeCompare(b.name, "en", { numeric: true });

/** The folders by name and the files in each by name, as a code editor lists them. `files`: from `ideFiles`. */
export function siteTree(draft: SiteDraft, files: readonly SiteFile[]): TreeFolder[] {
  const byId = new Map(files.map((file) => [file.id, file]));
  const row = (file: SiteFile): TreeRow => ({ id: file.id, name: baseName(file.path), file, hidden: file.hidden === true });
  const rowsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []).map(row);

  const [header, footer, card] = PARTS.map((key): TreeRow => {
    const file = byId.get(key) ?? null;
    const fromTheme = key !== "card" && (namesChromeFile(key, draft[key]) || chromeFromFile(key, draft[key], draft.theme) !== null);
    return { id: key, name: file ? baseName(file.path) : PART_NAMES[key], file, hidden: false, ...(!fromTheme && { part: { key, state: partState(draft, key) } }) };
  }) as [TreeRow, TreeRow, TreeRow];
  const sections = draft.pages.flatMap(({ id: pageId, content }) =>
    content.sections.flatMap(({ id: sectionId }, index) => rowsOf([pageFileId(pageId, sectionId)]).map((own) => ({ ...own, place: { pageId, sectionId, index, count: content.sections.length } }))),
  );
  const blocks = draft.blocks.flatMap((block) => rowsOf([blockFileId(block.id)]).map((own) => ({ ...own, blockId: block.id })));

  const theme = draft.theme;
  const folder = (path: string, rows: TreeRow[]): TreeFolder[] => (rows.length ? [{ path, rows: rows.sort(byName) }] : []);
  const themeRows = (path: string) => rowsOf(THEME_FILE_IDS.filter((id) => byId.get(id)?.path.startsWith(`${path}/`)));
  // The theme's header and footer have one name, so they are only edited.
  const sharedRows = (type: ThemeFileType, names: string[]) =>
    names.flatMap((name) => rowsOf([type === "section" ? sectionFileId(name) : snippetFileId(name)]).map((own): TreeRow => ({ ...own, ...(!(type === "section" && CHROME_PARTS.some((part) => part === name)) && { shared: { type, name } }) })));
  const shared = { sections: sharedRows("section", Object.keys(theme?.sections ?? {})), snippets: sharedRows("snippet", Object.keys(theme?.snippets ?? {})) };
  // The original card is a name with no file: a theme with a product card of its own shows that one.
  const cards = card.file === null && theme && Object.hasOwn(theme.snippets, "product-card") ? [] : [card];

  return [
    ...folder("assets", themeRows("assets")),
    ...folder("blocks", blocks),
    ...folder("config", [...rowsOf(["theme"]), ...themeRows("config")]),
    ...folder("layout", themeRows("layout")),
    ...folder("locales", themeRows("locales")),
    ...folder("sections", [header, footer, ...shared.sections, ...sections]),
    ...folder("snippets", [...cards, ...shared.snippets]),
    { path: "templates", rows: draft.pages.flatMap(({ id, slug, isHome, kind }) => rowsOf([templateFileId(id)]).map((own) => ({ ...own, name: own.file!.path.slice("templates/".length), page: { id, slug, isHome, ...(kind && { kind }) } }))).sort(byName) },
  ];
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
export const FILE_ACTIONS = ["convertToCode", "replaceWithCode", "backToOriginal", "newSection", "newBelow", "duplicate", "rename", "moveUp", "moveDown", "hide", "show", "delete"] as const;
export type FileAction = (typeof FILE_ACTIONS)[number];
/** A separator goes before each of these when something is above it. */
export const ACTION_GROUP_STARTS: ReadonlySet<FileAction> = new Set<FileAction>(["newBelow", "moveUp", "delete"]);

/** What this file's menu offers, in order. The theme's settings, words, styles and layout have no menu. */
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
  } else if (row.page) offered.add("newSection");
  else if (row.blockId) offered.add("rename").add("delete");
  else if (row.shared) offered.add("duplicate").add("rename").add("delete");
  return FILE_ACTIONS.filter((action) => offered.has(action));
}
