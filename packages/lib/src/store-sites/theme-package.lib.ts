/**
 * A store's website draft as a theme package: the files of a ZIP a developer
 * downloads, edits in their own editor and uploads to this store or another
 * one (ROADMAP.md F-148h). Pure; `theme-package.server.ts` zips, unzips and
 * writes the draft.
 *
 * The files are the Code Editor's own (`siteFiles`), plus what those files
 * leave out:
 *
 * - `tallaby.json`: the format and the language the texts are written in first.
 * - `pages/<page>/_page.json`: the page's address and names, the order of its
 *   sections, and each code section's settings, blocks and frame.
 * - `parts/_parts.json`: the same for a header, footer or product card in code.
 *
 * - A theme on shared files (F-148) is written in the Code Editor's own folders
 *   instead (`theme-folders.lib.ts`): `templates/` for `pages/`, and no `parts/`.
 *
 * All of them are optional on import: a folder of `.liquid` files is a page, in
 * name order. My Blocks are not part of a package. Nothing here trusts a file:
 * every section goes through the code checks and the draft validator.
 */
import {
  MAX_PAGE_CODE_BYTES,
  MAX_PAGES,
  isTemplatePage, pageKindOf, templatePageSlug, type PageKind, PRODUCT_PAGE_SLUG,
  applyThemeChange,
  contentWithoutThemeFiles,
  designSystemSchema,
  isThemeFileName,
  rebasePageContentLocale,
  rebaseSectionLocale,
  sectionInstanceSchema,
  slugSchema,
  themeFilesUsed,
  type ComponentNode,
  type DesignSystem,
  type PageContent,
  type SectionInstance,
  type SiteConfigIssue,
  type SiteLocale,
  type ThemeFiles,
  type ValidatePageContentResult,
} from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { chromeCodeNode } from "@workspace/store-sections/config";
import type { CodeIssue } from "@workspace/store-sections/code-issues";
import { chromeWithCode, codeBytes, codeSection, findCodeCard, instanceFromBlock, productLists, replaceCards, withCodeProps, type ChromePartKey, type CodeProps, type MakeId } from "./blocks.lib";
import { applyFile, codeNodeOfFile, fileTooLarge, issuesInFile, parseFileId, parseJson, schemaIssues, sectionFileId, siteFiles, snippetFileId, themeIssues, validatorIssues, type CodeFromFile, type SiteDraft, type SiteDraftPage } from "./site-files.lib";
import { fromThemeFolders, isThemeFolderFile, toThemeFolders } from "./theme-folders.lib";

/** 3: a theme with shared files (F-148) in the Code Editor's folders; 2 had them beside `pages/` and `parts/`. A theme without them is still 1. All of them open. */
export const THEME_PACKAGE_FORMAT = 3;
export const PACKAGE_FILE = "tallaby.json";
export const PAGE_FILE = "_page.json";
export const PARTS_FILE = "parts/_parts.json";
const THEME_FILE = "theme/theme.json";

type PageNames = { ar?: string; en?: string };
export type PackagePage = SiteDraftPage & { kind?: PageKind; name: PageNames; showInNav: boolean };
export type PackageDraft = Omit<SiteDraft, "pages"> & { pages: PackagePage[] };

/** A code element's part of `_page.json` or `_parts.json`: all its `.liquid` file doesn't hold. */
type CodeEntry = { name?: unknown; settings?: unknown; blocks?: unknown; section?: unknown };

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const dirName = (path: string) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

function codeEntry(node: ComponentNode, instance?: SectionInstance): CodeEntry {
  const { name, settings, blocks } = node.props;
  const { id: _id, ...section } = (instance && withCodeProps(instance, {})) ?? ({} as SectionInstance);
  return { ...(name !== undefined && { name }), settings: settings ?? {}, blocks: blocks ?? [], ...(instance && { section }) };
}

/** Every file of the package by path. A page with no sections has nothing to say and is left out. */
export function themePackageFiles(draft: PackageDraft): Record<string, string> {
  const files: Record<string, string> = { [PACKAGE_FILE]: toJson({ format: draft.theme ? THEME_PACKAGE_FORMAT : 1, defaultLocale: draft.defaultLocale }) };
  const parts: Record<string, CodeEntry> = {};
  const pages = new Map<string, { dir: string; sections: unknown[] }>();
  for (const file of siteFiles(draft)) {
    const ref = parseFileId(file.id);
    if (!ref || ref.type === "block") continue;
    files[file.path] = file.text;
    // A section that draws a shared file is whole in its own `.json`.
    const node = file.kind === "liquid" ? codeNodeOfFile(draft, file.id) : null;
    if (ref.type === "page") {
      const page = pages.get(ref.pageId) ?? { dir: dirName(file.path), sections: [] };
      const instance = draft.pages.find((p) => p.id === ref.pageId)!.content.sections.find((s) => s.id === ref.sectionId)!;
      page.sections.push({ file: baseName(file.path), id: ref.sectionId, ...(node && codeEntry(node, instance)) });
      pages.set(ref.pageId, page);
    } else if (node && (ref.type === "header" || ref.type === "footer" || ref.type === "card")) {
      parts[ref.type] = codeEntry(node, ref.type === "card" ? undefined : draft[ref.type]!);
    }
  }
  for (const page of draft.pages) {
    const own = pages.get(page.id);
    if (!own) continue;
    const { slug, isHome, kind, name, showInNav } = page;
    files[`${own.dir}/${PAGE_FILE}`] = toJson({ slug, ...(isHome && { isHome }), ...(kind && { kind }), name, showInNav, sections: own.sections });
  }
  if (Object.keys(parts).length) files[PARTS_FILE] = toJson(parts);
  return draft.theme ? toThemeFolders(files, draft.defaultLocale) : files;
}

// ---------------------------------------------------------------------------
// Which files of a ZIP are used
// ---------------------------------------------------------------------------

export type SkipReason = "script" | "media" | "other" | "noProductLists";
export type SkippedFile = { path: string; reason: SkipReason };

const SLUG_DIR = "[a-z0-9][a-z0-9-]{0,99}";
/** The files a theme's pages share: their ids in the Code Editor by path. */
function sharedFileId(path: string): string | null {
  const fixed: Record<string, string> = { "config/settings_schema.json": "settings-schema", "config/settings_data.json": "settings-data", "locales/ar.json": "words:ar", "locales/en.json": "words:en", "assets/theme.css": "css", "layout/theme.liquid": "layout" };
  if (Object.hasOwn(fixed, path)) return fixed[path]!;
  const [, folder, name] = /^(sections|snippets)\/([^/]+)\.liquid$/.exec(path) ?? [];
  return isThemeFileName(name) ? (folder === "sections" ? sectionFileId(name) : snippetFileId(name)) : null;
}
const USED = new RegExp(`^(?:tallaby\\.json|theme/theme\\.json|parts/(?:_parts\\.json|(?:header|footer)\\.(?:liquid|json)|product-card\\.liquid)|pages/${SLUG_DIR}/(?:_page\\.json|[A-Za-z0-9][A-Za-z0-9._-]{0,99}\\.(?:liquid|json)))$`);
/** What a computer adds by itself, and notes for people: left out without a word. */
const SILENT = /(?:^|\/)(?:__MACOSX\/|\.[^./]|Thumbs\.db$|desktop\.ini$|README(?:\.[a-z]+)?$|LICENSE(?:\.[a-z]+)?$)/i;

/** The names in a ZIP, with "/" between folders and without one folder around everything ("my-theme/pages/…"). */
export function packagePaths(names: readonly string[]): Map<string, string> {
  const clean = names.map((name) => [name, name.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "")] as const).filter(([, path]) => path && !path.endsWith("/"));
  const known = clean.filter(([, path]) => !SILENT.test(path));
  const top = known[0]?.[1].split("/")[0];
  const wrapped = top !== undefined && !/^(?:theme|parts|pages|blocks|config|layout|locales|assets|sections|snippets|templates)$/.test(top) && known.every(([, path]) => path.startsWith(`${top}/`));
  return new Map(clean.map(([name, path]) => [name, wrapped && path.startsWith(`${top}/`) ? path.slice(top.length + 1) : path]));
}

/** What happens to one path of a package: used, left out with a reason, or left out silently. */
export function packageFileUse(path: string): "used" | "silent" | SkipReason {
  if (USED.test(path) || isThemeFolderFile(path) || sharedFileId(path) !== null) return "used";
  if (SILENT.test(path)) return "silent";
  if (/\.(?:m?js|cjs|jsx|tsx?|vue)$/i.test(path)) return "script";
  return /\.(?:png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|mov|mp3|woff2?|ttf|otf|eot)$/i.test(path) ? "media" : "other";
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

/** The draft an import goes into. */
export type ImportTarget = {
  defaultLocale: SiteLocale;
  header: SectionInstance | null;
  footer: SectionInstance | null;
  pages: (SiteDraftPage & { kind?: PageKind })[];
  /** The store's own shared files; a file of the package replaces the one with its name. */
  theme?: ThemeFiles | null;
  /** The store may get shared theme files, and template pages beside the product page (F-148); otherwise such a folder is a normal page. */
  templatePages?: boolean;
};

export type ImportedPage = { targetId: string | null; slug: string; kind: PageKind; name: PageNames; showInNav: boolean; content: PageContent };
/** What the import writes; a part that is absent stays as it is. */
export type ThemeImportWrites = {
  /** Every shared file the store has then. */
  theme?: ThemeFiles;
  designSystem?: DesignSystem;
  header?: SectionInstance;
  footer?: SectionInstance;
  pages: ImportedPage[];
};
export type FileProblem = { path: string; issues: CodeIssue[] };
/** What the import does, for the person to read before it happens. */
export type ThemeImportSummary = {
  pages: { slug: string; name: PageNames; isHome: boolean; isNew: boolean; sections: number }[];
  theme: boolean;
  /** Shared files of the package (F-148). */
  shared: number;
  header: boolean;
  footer: boolean;
  card: boolean;
  skipped: SkippedFile[];
  problems: FileProblem[];
};

/** `applied` is false for a check, and for a ZIP with problems: then nothing was written. */
export type ThemeImportResult = { applied: boolean; summary: ThemeImportSummary };

export type ThemeImportOptions = {
  makeId: MakeId;
  /** The server's full code check (`codeNodeFromFile`). */
  codeFromFile: CodeFromFile;
  /** The draft validator with the store's sections and the server's code checks. `theme`: the shared files, checked too. */
  validate: (content: unknown, theme?: ThemeFiles) => ValidatePageContentResult;
  /** Called between sections, so a big package never holds the server. */
  pause?: () => Promise<void>;
};

/** A page's list may hold the values of up to 80 sections. */
const MAX_LIST_VALUES = 200_000;
const ID_RE = /^[A-Za-z0-9_:-]{1,64}$/;

function names(value: unknown): PageNames {
  if (!isRecord(value)) return {};
  const read = (key: "ar" | "en") => (typeof value[key] === "string" ? value[key].trim().slice(0, 80) : "");
  const [ar, en] = [read("ar"), read("en")];
  return { ...(ar && { ar }), ...(en && { en }) };
}

function nodeIds(instance: SectionInstance): string[] {
  const out: string[] = [];
  const walk = (nodes: readonly ComponentNode[]) => {
    for (const node of nodes) {
      out.push(node.id);
      walk(node.children);
    }
  };
  walk(instance.componentTree ?? []);
  return out;
}

/**
 * Reads the package's files (paths from `packagePaths`, only those `packageFileUse`
 * calls "used") against the store's draft. Pages match by address: the home
 * page, the product page and a page with the same slug are replaced, any other
 * is new, and a page the package doesn't have stays. With problems nothing may
 * be written.
 */
export async function planThemeImport(zip: ReadonlyMap<string, string>, target: ImportTarget, options: ThemeImportOptions): Promise<{ writes: ThemeImportWrites; summary: ThemeImportSummary }> {
  const { files, pathOf } = fromThemeFolders(zip);
  const plan = await planImport(files, target, options);
  // Problems and left-out files are named as they are in the ZIP. A list that was taken apart has other lines.
  const problems = new Map<string, CodeIssue[]>();
  for (const { path, issues } of plan.summary.problems) {
    const own = pathOf(path);
    const known = problems.get(own.path) ?? [];
    problems.set(own.path, [...known, ...(own.sameText ? issues : issues.map(({ line: _line, column: _column, ...issue }) => issue))]);
  }
  plan.summary.problems = [...problems].map(([path, issues]) => ({ path, issues }));
  plan.summary.skipped = plan.summary.skipped.map((file) => ({ ...file, path: pathOf(file.path).path }));
  return plan;
}

async function planImport(files: ReadonlyMap<string, string>, target: ImportTarget, options: ThemeImportOptions): Promise<{ writes: ThemeImportWrites; summary: ThemeImportSummary }> {
  const { makeId, pause } = options;
  const writes: ThemeImportWrites = { pages: [] };
  const summary: ThemeImportSummary = { pages: [], theme: false, shared: 0, header: false, footer: false, card: false, skipped: [], problems: [] };
  const problem = (path: string, ...issues: CodeIssue[]) => {
    const known = summary.problems.find((p) => p.path === path);
    if (known) known.issues.push(...issues);
    else if (issues.length) summary.problems.push({ path, issues });
  };
  const json = (path: string, maxValues?: number): Record<string, unknown> | null => {
    const text = files.get(path);
    if (text === undefined) return null;
    const tooLarge = fileTooLarge(text);
    if (tooLarge) return problem(path, tooLarge), null;
    const parsed = parseJson(text, maxValues);
    return "issue" in parsed ? (problem(path, parsed.issue), null) : parsed.value;
  };

  // The base language of the package's texts; without one, the store's own.
  const { defaultLocale } = json(PACKAGE_FILE) ?? {};
  const from: SiteLocale = defaultLocale === "ar" || defaultLocale === "en" ? defaultLocale : target.defaultLocale;
  const rebase = <T>(value: T, change: (value: T, from: SiteLocale, to: SiteLocale) => T) => (from === target.defaultLocale ? value : change(value, from, target.defaultLocale));

  const code = (path: string, entry: CodeEntry): CodeProps | null => {
    const text = files.get(path)!;
    const tooLarge = fileTooLarge(text);
    if (tooLarge) return problem(path, tooLarge), null;
    const { props, issues } = options.codeFromFile(text, { name: entry.name, settings: entry.settings, blocks: entry.blocks }, shared && new Set(Object.keys(shared.snippets)));
    return issues.length ? (problem(path, ...issuesInFile(text, issues)), null) : props;
  };
  /** The section a code element sat in, when the list has one that still holds a code element. */
  const frame = (listPath: string, entry: CodeEntry, id: string): SectionInstance | null => {
    if (entry.section === undefined) return null;
    const parsed = sectionInstanceSchema.safeParse(isRecord(entry.section) ? { ...entry.section, id } : null);
    if (parsed.success) return parsed.data;
    problem(listPath, ...schemaIssues(files.get(listPath)!, parsed.error.issues.map((issue) => ({ ...issue, path: [] }))));
    return null;
  };
  const treeSection = (path: string, id: string): SectionInstance | null => {
    const value = json(path);
    if (!value) return null;
    const parsed = sectionInstanceSchema.safeParse({ ...value, id });
    return parsed.success ? parsed.data : (problem(path, ...schemaIssues(files.get(path)!, parsed.error.issues)), null);
  };
  const fileOf = (path: string) => ({ kind: path.endsWith(".json") ? ("json" as const) : ("liquid" as const), text: files.get(path) ?? "" });

  // ---- Theme ----
  const theme = json(THEME_FILE);
  if (theme) {
    const parsed = designSystemSchema.safeParse(theme);
    if (parsed.success) [writes.designSystem, summary.theme] = [parsed.data, true];
    else problem(THEME_FILE, ...schemaIssues(files.get(THEME_FILE)!, parsed.error.issues));
  }

  // ---- Shared files ----
  const sharedPaths = [...files.keys()].flatMap((path) => {
    const id = sharedFileId(path);
    return id === null ? [] : [{ path, id }];
  });
  let shared: ThemeFiles | undefined = target.theme ?? undefined;
  if (sharedPaths.length && !target.templatePages) problem(PACKAGE_FILE, { code: "zip_shared_files", message: "This store can't use a theme with shared files." });
  else if (sharedPaths.length) {
    // Every name first: a file may draw a snippet that is read after it.
    const names = (type: "section" | "snippet") => sharedPaths.flatMap(({ id }) => { const ref = parseFileId(id); return ref?.type === type ? [ref.name] : []; });
    const stored = target.theme ?? { version: 1 as const, sections: {}, snippets: {}, settings: { schema: [], values: {} }, words: { ar: {}, en: {} }, css: "" };
    let next: ThemeFiles = {
      ...stored,
      sections: { ...stored.sections, ...Object.fromEntries(names("section").map((name) => [name, { source: "", schema: {} }])) },
      snippets: { ...stored.snippets, ...Object.fromEntries(names("snippet").map((name) => [name, ""])) },
    };
    let sound = true;
    for (const { path, id } of sharedPaths) {
      await pause?.();
      const applied = applyFile({ ...target, designSystem: {} as DesignSystem, blocks: [], theme: next }, id, files.get(path)!, { codeFromFile: options.codeFromFile });
      if (applied.success && applied.change.type === "files") next = applyThemeChange(next, applied.change.files);
      else {
        sound = false;
        if (!applied.success && applied.error === "invalid_content") problem(path, ...applied.issues);
      }
    }
    const checked = sound ? options.validate({ sections: [] }, next) : null;
    if (checked?.success) [writes.theme, shared, summary.shared] = [next, next, sharedPaths.length];
    else if (checked) {
      const pathOf = (issue: SiteConfigIssue) => sharedPaths.find(({ id }) => { const ref = parseFileId(id); return (ref?.type === "section" || ref?.type === "snippet") ? issue.path[1] === `${ref.type}s` && issue.path[2] === ref.name : ref?.type === "css" || ref?.type === "layout" ? issue.path[1] === ref.type : ref?.type === "settings-schema" && issue.path[1] === "settings"; });
      for (const issue of checked.issues) {
        const own = pathOf(issue);
        problem(own?.path ?? PACKAGE_FILE, ...themeIssues(own?.id ?? "", own ? files.get(own.path)! : "", [issue]));
      }
    }
  }
  /** A section that names a file nobody has would draw nothing. */
  const missingFiles = (path: string, sections: readonly SectionInstance[]) => {
    for (const name of themeFilesUsed(sections)) if (!shared || !Object.hasOwn(shared.sections, name)) problem(path, { code: "zip_missing_file", message: `sections/${name}.liquid isn't in the ZIP.`, params: { detail: `sections/${name}.liquid` } });
  };

  // ---- Header and footer ----
  const partEntries = json(PARTS_FILE, MAX_LIST_VALUES) ?? {};
  const entryOf = (value: unknown): CodeEntry => (isRecord(value) ? value : {});
  for (const part of ["header", "footer"] as const satisfies ChromePartKey[]) {
    const [liquid, tree] = [`parts/${part}.liquid`, `parts/${part}.json`];
    if (files.has(liquid) && files.has(tree)) {
      problem(liquid, { code: "zip_two_files", message: `Keep only one of ${part}.liquid and ${part}.json.` });
      continue;
    }
    const path = files.has(liquid) ? liquid : files.has(tree) ? tree : null;
    if (!path) continue;
    // The store's header stays the same section, whatever is in it.
    const id = target[part]?.id ?? makeId();
    let instance: SectionInstance | null;
    if (path === tree) instance = treeSection(path, id);
    else {
      const entry = entryOf(partEntries[part]);
      const props = code(path, entry);
      if (!props) continue;
      const around = frame(PARTS_FILE, entry, id);
      instance = (around && chromeCodeNode(around) && withCodeProps(around, props)) || chromeWithCode(part, target[part], props, makeId);
    }
    if (!instance) continue;
    missingFiles(path, [instance]);
    const checked = options.validate({ sections: [rebase(instance, rebaseSectionLocale)] }, shared);
    if (!checked.success) problem(path, ...validatorIssues(fileOf(path), checked.issues, ["sections", 0]));
    else if (checked.data.sections.length === 1) [writes[part], summary[part]] = [contentWithoutThemeFiles(checked.data).sections[0]!, true];
    else problem(path, { code: "unknown_section", message: "This section isn't available." });
  }

  // ---- Pages ----
  const dirs = new Map<string, string[]>();
  for (const path of files.keys()) {
    if (!path.startsWith("pages/")) continue;
    const dir = dirName(path);
    dirs.set(dir, [...(dirs.get(dir) ?? []), baseName(path)]);
  }
  type Draft = ImportedPage & { listPath: string; isHome: boolean; paths: string[] };
  const drafts: Draft[] = [];
  for (const [dir, all] of dirs) {
    const listPath = `${dir}/${PAGE_FILE}`;
    const meta = json(listPath, MAX_LIST_VALUES) ?? {};
    const isHome = meta.isHome === true || (meta.isHome === undefined && meta.slug === undefined && dir === "pages/home");
    const slug = typeof meta.slug === "string" ? meta.slug : dir.slice("pages/".length);
    const asked = slug === PRODUCT_PAGE_SLUG ? "product" : pageKindOf(meta.kind);
    const kind: PageKind = !isHome && (asked === "product" || target.templatePages) ? asked : "page";
    const existing = target.pages.find((p) => (isHome ? p.isHome : kind !== "page" ? p.kind === kind : p.slug === slug));
    const badSlug = !isHome && kind === "page" && (existing ? existing.isHome || isTemplatePage(existing) : !slugSchema.safeParse(slug).success);
    if (badSlug) {
      problem(listPath, { code: "zip_bad_slug", message: `A page can't have the address "${slug}".`, params: { detail: slug } });
      continue;
    }
    const finalSlug = existing?.slug ?? (kind === "page" ? slug : templatePageSlug(kind));
    if (drafts.some((d) => (existing ? d.targetId === existing.id : d.slug === finalSlug))) {
      problem(listPath, { code: "zip_same_page", message: "Two folders are for the same page.", params: { detail: finalSlug || "home" } });
      continue;
    }

    // The list's order first, then files it doesn't name, by name.
    const own = all.filter((file) => file !== PAGE_FILE).sort((a, b) => (a < b ? -1 : 1));
    const listed: { file: string; entry: CodeEntry & { id?: unknown } }[] = [];
    for (const item of Array.isArray(meta.sections) ? meta.sections : []) {
      if (!isRecord(item) || typeof item.file !== "string") continue;
      if (own.includes(item.file)) listed.push({ file: item.file, entry: item });
      else problem(listPath, { code: "zip_missing_file", message: `${item.file} isn't in the folder.`, params: { detail: item.file.slice(0, 120) } });
    }
    const order = [...listed, ...own.filter((file) => !listed.some((l) => l.file === file)).map((file) => ({ file, entry: {} as CodeEntry & { id?: unknown } }))];

    const sections: SectionInstance[] = [];
    const paths: string[] = [];
    const usedIds = new Set<string>();
    for (const { file, entry } of order) {
      await pause?.();
      const path = `${dir}/${file}`;
      const id = typeof entry.id === "string" && ID_RE.test(entry.id) && !usedIds.has(entry.id) ? entry.id : makeId();
      let instance: SectionInstance | null;
      if (file.endsWith(".json")) instance = treeSection(path, id);
      else {
        const props = code(path, entry);
        if (!props) continue;
        const around = frame(listPath, entry, id);
        instance = (around && codeSectionNode(around.componentTree) && withCodeProps(around, props)) || { ...codeSection(props, makeId), id };
      }
      if (!instance) continue;
      // A copied file brings its elements' ids along: the copy gets its own.
      const ids = nodeIds(instance);
      if (new Set(ids).size < ids.length || ids.some((nodeId) => usedIds.has(nodeId))) instance = { ...instanceFromBlock({ instance }, makeId), id };
      for (const used of [id, ...nodeIds(instance)]) usedIds.add(used);
      missingFiles(path, [instance]);
      sections.push(instance);
      paths.push(path);
    }
    const name = names(meta.name);
    drafts.push({
      targetId: existing?.id ?? null,
      slug: finalSlug,
      kind,
      name: name.ar || name.en ? name : { [target.defaultLocale]: finalSlug || "home" },
      showInNav: kind === "page" && meta.showInNav !== false,
      content: rebase({ sections } as PageContent, rebasePageContentLocale),
      listPath,
      isHome,
      paths,
    });
  }
  if (target.pages.length + drafts.filter((d) => d.targetId === null).length > MAX_PAGES) {
    problem(PACKAGE_FILE, { code: "zip_too_many_pages", message: `A store can have up to ${MAX_PAGES} pages.`, params: { detail: String(MAX_PAGES) } });
  }

  // ---- Product card: one for every list of the store, so for the pages that stay too ----
  const cardPath = "parts/product-card.liquid";
  const untouched = target.pages.filter((page) => !drafts.some((d) => d.targetId === page.id));
  let others: { page: ImportTarget["pages"][number]; content: PageContent }[] = [];
  if (files.has(cardPath)) {
    if (![...drafts, ...untouched].some((page) => productLists(page.content).length)) summary.skipped.push({ path: cardPath, reason: "noProductLists" });
    else {
      const own = findCodeCard(drafts).node?.props;
      const props = code(cardPath, isRecord(partEntries.card) ? partEntries.card : { settings: own?.settings, blocks: own?.blocks });
      if (props) {
        summary.card = true;
        for (const draft of drafts) draft.content = replaceCards(draft.content, props, makeId).content;
        others = untouched.map((page) => ({ page, content: replaceCards(page.content, props, makeId).content })).filter(({ page, content }) => content !== page.content);
      }
    }
  }

  // ---- The whole pages, as a draft save and Publish check them ----
  const chrome = [writes.header ?? target.header, writes.footer ?? target.footer];
  const tooBig = (content: PageContent) => codeBytes([...content.sections, ...chrome]) > MAX_PAGE_CODE_BYTES;
  for (const draft of drafts) {
    await pause?.();
    const { listPath, isHome, paths, ...page } = draft;
    const checked = options.validate(page.content, shared);
    if (!checked.success) {
      paths.forEach((path, index) => {
        const inside = checked.issues.filter((issue) => issue.path[0] === "sections" && issue.path[1] === index);
        if (inside.length) problem(path, ...validatorIssues(fileOf(path), inside, ["sections", index]));
      });
      const outside = checked.issues.filter((issue) => issue.path[0] !== "sections" || typeof issue.path[1] !== "number" || issue.path[1] >= paths.length);
      if (outside.length) problem(listPath, ...validatorIssues({ kind: "liquid", text: "" }, outside));
      continue;
    }
    if (tooBig(checked.data)) {
      const detail = `${MAX_PAGE_CODE_BYTES / 1024} KB`;
      problem(listPath, { code: "zip_page_too_big", message: `This page has more code than ${detail}.`, params: { detail } });
      continue;
    }
    writes.pages.push({ ...page, content: checked.data });
    summary.pages.push({ slug: page.slug, name: page.name, isHome, isNew: page.targetId === null, sections: checked.data.sections.length });
  }
  for (const { page, content } of others) {
    // A page that isn't in the package can't stop the import: it keeps its card when the new one doesn't fit.
    const checked = options.validate(content, shared);
    if (!checked.success || tooBig(checked.data)) continue;
    writes.pages.push({ targetId: page.id, slug: page.slug, kind: page.kind ?? "page", name: {}, showInNav: true, content: checked.data });
  }
  return { writes, summary };
}
