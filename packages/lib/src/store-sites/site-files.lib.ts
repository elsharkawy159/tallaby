/**
 * A store's website draft as files, for the Code Editor (ROADMAP.md F-119d,
 * code-blocks design §7.2). Pure and browser-safe.
 *
 * A file is a view of the draft, never a copy: `siteFiles` writes the list and
 * `applyFile` puts one file's text back into the draft it came from.
 *
 * - A code section, a header or footer that is all code, the code product card
 *   and a saved code block are `.liquid`, in the one-file format of the Code
 *   tab (`joinSectionFile`). The element's settings, blocks and name, and the
 *   section around it, are not in the file and stay as they are.
 * - Every other section is `.json`: the whole section without its id.
 * - `theme.json` is the design system.
 * - A store on theme files (F-148) also has the files its pages share: section
 *   files, snippets, the theme's settings, words and stylesheet. Its draft
 *   holds their code in every node that names one (`withThemeFiles`), as a
 *   published site is read. A page section that draws a shared file is `.json`:
 *   it holds only its own values.
 *
 * Ids are stable (`theme`, `header`, `footer`, `card`,
 * `page:<pageId>:<sectionId>`, `block:<blockId>`, and `THEME_FILE_IDS`,
 * `section:<name>`, `snippet:<name>` for the shared files); paths come from names and
 * order, so they may change when a section is renamed or moved.
 */
import type { ComponentNode, DesignSystem, PageContent, SectionInstance, SiteConfigIssue, SiteLocale } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import {
  MAX_NODES_PER_SECTION,
  applyThemeChange,
  DEFAULT_THEME_LAYOUT,
  layoutParts,
  CHROME_FILE_VALUES_PROP,
  chromeCodeNode,
  chromeFileNode,
  chromeFromFile,
  readChromeFileValues,
  setChromeFileValues,
  designSystemSchema,
  isThemeFileName,
  sectionInstanceSchema,
  themeChangeSchema,
  themeFileOf,
  withThemeFiles,
  withoutThemeFiles,
  type PageKind,
  type ThemeChange,
  type ThemeFiles,
  type ThemeSection,
} from "@workspace/store-sections/config";
import { describeJsonError, joinSectionFile, sectionFilePositions, splitSectionFile } from "@workspace/store-sections/code-file";
import { positionAt, positionsIn, type CodeIssue } from "@workspace/store-sections/code-issues";
import { cardVersion, findCodeCard, replaceCards, withCodeProps, type ChromePartKey, type CodeProps, type MakeId, type SavedBlock } from "./blocks.lib";

/** `kind`: absent for a normal page; else the shop page it is the layout of. */
export type SiteDraftPage = { id: string; slug: string; isHome: boolean; kind?: PageKind; content: PageContent };

export type SiteDraft = {
  defaultLocale: SiteLocale;
  designSystem: DesignSystem;
  header: SectionInstance | null;
  footer: SectionInstance | null;
  pages: SiteDraftPage[];
  blocks: SavedBlock[];
  /** The store's theme files; the header, footer and pages hold their code. Absent: every section has its own code. */
  theme?: ThemeFiles | null;
};

export type SiteFile = {
  id: string;
  path: string;
  kind: "liquid" | "json" | "css";
  /** The section's or block's name; null for the theme's own files and the parts, which the editor names by their path. */
  title: { ar: string; en: string } | null;
  /** Page sections only: hidden on every device. */
  hidden?: boolean;
  text: string;
};

/**
 * The versions a file save is checked against: one per page, one for the
 * header and footer together, one for the theme, one per block and one for
 * the product card (null while it is the original).
 */
export type SiteVersions = {
  pages: Record<string, number>;
  chromeVersion: number;
  designVersion: number;
  blocks: Record<string, string>;
  card: string | null;
};
/** What a save changed, to merge into the versions the editor holds (`mergeVersions`). */
export type SiteVersionsPatch = Partial<SiteVersions>;

/**
 * Codes `applyFile` and `saveSiteFile` add to `CODE_ISSUE_CODES`: problems in a
 * `.json` file and the validator's own. `params.path` is where in the file.
 */
export const SITE_FILE_ISSUE_CODES = [
  "json_invalid",
  "json_not_object",
  "json_not_list",
  "invalid_schema",
  "invalid_config",
  "unsupported_version",
  "too_large",
  "too_deep",
  "tree_too_deep",
  "tree_too_large",
  "duplicate_section_id",
  "unknown_section",
  "unsupported_section_version",
  "code_too_large",
  // A theme ZIP's own problems (`theme-package.lib.ts`).
  "zip_not_text",
  "zip_two_files",
  "zip_missing_file",
  "zip_bad_slug",
  "zip_same_page",
  "zip_too_many_pages",
  "zip_page_too_big",
  "zip_shared_files",
  /** The Code Editor's list of a page's sections: one is missing, unknown or there twice. */
  "template_sections",
  /** Last in a list cut at `MAX_FILE_ISSUES`: `params.count` more problems aren't in it. */
  "more_issues",
] as const;

/**
 * One file's text, in UTF-8 bytes: what can be typed, checked, drawn and saved,
 * in the Code Editor and the Code tab. A preview sends it with up to 200 KB of
 * values, which must fit a server action's 1 MB. The biggest section of our
 * templates is about 73,000 characters, the biggest theme 500; a code section's
 * template and stylesheet have their own, smaller limits (`code-node.ts`).
 */
export const MAX_SITE_FILE_BYTES = 512 * 1024;
/** A theme ZIP (F-148h, `theme-package.server.ts`): it is sent in one server action, whose body may be 1 MB. */
export const MAX_THEME_ZIP_BYTES = 900 * 1024;
/** Problems shown (and placed in the text) for one file; the rest are only counted. */
export const MAX_FILE_ISSUES = 50;
/** Checked before the schema, which gives a problem per bad value: our biggest section has 1,190 values, 25 levels deep. */
const MAX_JSON_VALUES = 20_000;
const MAX_JSON_DEPTH = 100;

// ---------------------------------------------------------------------------
// File ids and versions
// ---------------------------------------------------------------------------

export type SiteFileRef =
  | { type: "theme" | "header" | "footer" | "card" }
  | { type: "page"; pageId: string; sectionId: string }
  | { type: "block"; blockId: string }
  /** The theme's shared files (F-148). They are saved together with the design system, so they share its version. */
  | { type: "section" | "snippet"; name: string }
  | { type: "settings-schema" | "settings-data" | "css" | "layout" }
  | { type: "words"; locale: SiteLocale };

/** The files every theme has, whatever its sections and snippets are. */
export const THEME_FILE_IDS = ["layout", "settings-schema", "settings-data", "words:ar", "words:en", "css"] as const;
export const sectionFileId = (name: string) => `section:${name}`;
export const snippetFileId = (name: string) => `snippet:${name}`;

export const pageFileId = (pageId: string, sectionId: string) => `page:${pageId}:${sectionId}`;
export const blockFileId = (blockId: string) => `block:${blockId}`;

export function parseFileId(id: string): SiteFileRef | null {
  if (id === "theme" || id === "header" || id === "footer" || id === "card" || id === "settings-schema" || id === "settings-data" || id === "css" || id === "layout") return { type: id };
  if (id === "words:ar" || id === "words:en") return { type: "words", locale: id === "words:ar" ? "ar" : "en" };
  const shared = /^(section|snippet):(.+)$/.exec(id);
  if (shared) return isThemeFileName(shared[2]) ? { type: shared[1] as "section" | "snippet", name: shared[2] } : null;
  // A section id may itself hold ":".
  const page = /^page:([^:]+):(.+)$/.exec(id);
  if (page) return { type: "page", pageId: page[1]!, sectionId: page[2]! };
  const block = /^block:(.+)$/.exec(id);
  return block ? { type: "block", blockId: block[1]! } : null;
}

/** The version to send with a save of this file; null when the file is not there. */
export function fileVersion(id: string, versions: SiteVersions): number | string | null {
  const ref = parseFileId(id);
  switch (ref?.type) {
    case "theme":
    case "section":
    case "snippet":
    case "settings-schema":
    case "settings-data":
    case "words":
    case "layout":
    case "css":
      return versions.designVersion;
    case "header":
    case "footer":
      return versions.chromeVersion;
    case "card":
      return versions.card;
    case "page":
      return versions.pages[ref.pageId] ?? null;
    case "block":
      return versions.blocks[ref.blockId] ?? null;
    default:
      return null;
  }
}

export function mergeVersions(versions: SiteVersions, patch: SiteVersionsPatch): SiteVersions {
  return { ...versions, ...patch, pages: { ...versions.pages, ...patch.pages }, blocks: { ...versions.blocks, ...patch.blocks } };
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Arabic letters in Latin ones, close enough to recognise a file by its name. */
const LATIN: Record<string, string> = Object.fromEntries(
  [
    "ا a", "ٱ a", "ب b", "ت t", "ث th", "ج g", "ح h", "خ kh", "د d", "ذ z", "ر r", "ز z", "س s", "ش sh",
    "ص s", "ض d", "ط t", "ظ z", "ع a", "غ gh", "ف f", "ق q", "ك k", "ل l", "م m", "ن n", "ه h", "ة a", "و w", "ي y", "ى a",
  ].map((pair) => [pair[0]!, pair.slice(2)]),
);

const MAX_SLUG_LENGTH = 50;

/** A file name from a section's name: lowercase a–z, 0–9 and "-"; "" when nothing is left. */
export function fileSlug(name: string): string {
  return name
    .normalize("NFKD")
    // NFKD splits أ, ؤ and ئ into a plain letter and a mark; the marks (diacritics and Latin accents too) go.
    .replace(/\p{M}+/gu, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[ء-يٱ]/g, (ch) => LATIN[ch] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, "");
}

type Names = { ar: string; en: string };

/** A stored name (one string, or `{ ar, en }`) in both languages; null when it is empty. */
function namesOf(value: unknown): Names | null {
  if (typeof value === "string") return value.trim() ? { ar: value.trim(), en: value.trim() } : null;
  if (!value || typeof value !== "object") return null;
  const { ar, en } = value as Record<string, unknown>;
  const a = typeof ar === "string" ? ar.trim() : "";
  const e = typeof en === "string" ? en.trim() : "";
  return a || e ? { ar: a || e, en: e || a } : null;
}

/** The Layers name of a tree section's root: `props.label` is in the store's default language. */
function labelOf(root: ComponentNode | undefined, defaultLocale: SiteLocale): Names | null {
  const translations = root?.props.translations as Record<string, Record<string, unknown> | undefined> | undefined;
  const read = (locale: SiteLocale) => {
    const own = translations?.[locale]?.label;
    return typeof own === "string" && own.trim() ? own : locale === defaultLocale ? root?.props.label : undefined;
  };
  return namesOf({ ar: read("ar"), en: read("en") }) ?? namesOf(root?.props.label);
}

/** What a section is called, and the name its file is made from. */
function sectionNames(instance: SectionInstance, code: ComponentNode | null, defaultLocale: SiteLocale): { title: Names; slug: string } {
  const schema = code?.props.schema as { name?: unknown } | undefined;
  const label = labelOf(instance.componentTree?.[0], defaultLocale);
  // The design it started from ("hero-split@2") names a Drag & Drop file best: the same in every language.
  const design = code ? "" : (instance.source?.split("@")[0] ?? "");
  const named = code ? (namesOf(code.props.name) ?? namesOf(schema?.name) ?? label) : label;
  const title = named ?? namesOf(design.replace(/-/g, " ")) ?? { ar: instance.sectionId, en: instance.sectionId };
  return { title, slug: design || (named ? fileSlug(named.en) || fileSlug(named.ar) : "") };
}

/** The name a section's file is made from; "" when it has none. */
export const sectionFileSlug = (instance: SectionInstance, defaultLocale: SiteLocale): string => sectionNames(instance, codeSectionNode(instance.componentTree), defaultLocale).slug;

/** Names already used in one folder: a second "hero" is "hero-2", with no name "section", then "section-2". */
function folder() {
  const used = new Set<string>();
  return (name: string): string => {
    const base = name || "section";
    let candidate = base;
    for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}`;
    used.add(candidate);
    return candidate;
  };
}

// ---------------------------------------------------------------------------
// Hidden sections
// ---------------------------------------------------------------------------

type Styled = { style?: Record<string, unknown>; breakpointStyles?: Record<string, Record<string, unknown>> };

const hiddenEverywhere = (target: Styled | undefined) =>
  target?.style?.hidden === true && target.breakpointStyles?.tablet?.hidden === true && target.breakpointStyles?.mobile?.hidden === true;

/** Hidden on every device. `hidden` is per device and never inherited, so each of the three says it. */
export function isSectionHidden(instance: SectionInstance): boolean {
  return hiddenEverywhere(instance) || (instance.componentTree?.length === 1 && hiddenEverywhere(instance.componentTree[0]));
}

function shown<T extends Styled>(target: T): T {
  const without = (style: Record<string, unknown>) => {
    const { hidden: _hidden, ...rest } = style;
    return rest;
  };
  return {
    ...target,
    ...(target.style && { style: without(target.style) }),
    ...(target.breakpointStyles && { breakpointStyles: Object.fromEntries(Object.entries(target.breakpointStyles).map(([bp, style]) => [bp, without(style)])) }),
  };
}

/** The section hidden or shown on every device, as Drag & Drop's own hide button writes it for each one. */
export function withSectionHidden(instance: SectionInstance, hidden: boolean): SectionInstance {
  if (hidden) {
    const bps = instance.breakpointStyles ?? {};
    return {
      ...instance,
      style: { ...instance.style, hidden: true },
      breakpointStyles: { ...bps, tablet: { ...bps.tablet, hidden: true }, mobile: { ...bps.mobile, hidden: true } },
    };
  }
  // Drag & Drop can also hide the section's root element.
  const [root, ...rest] = instance.componentTree ?? [];
  return { ...shown(instance), ...(root && { componentTree: [shown(root), ...rest] }) };
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

/** The known keys first, in reading order, so a file reads the same whatever order the database gives. */
function inOrder(value: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of [...keys, ...Object.keys(value)]) if (value[key] !== undefined) out[key] = value[key];
  return out;
}

const INSTANCE_KEYS = ["sectionId", "version", "source", "props", "translations", "style", "breakpointStyles", "animation", "customCss", "slots"];
const NODE_KEYS = ["id", "type", "props", "style", "breakpointStyles", "layout", "customCss"];

const nodeJson = (node: ComponentNode): Record<string, unknown> => {
  const { children, ...rest } = node;
  return { ...inOrder(rest, NODE_KEYS), children: children.map(nodeJson) };
};

function sectionJson(instance: SectionInstance): string {
  const { id: _id, componentTree, ...rest } = instance;
  return toJson({ ...inOrder(rest, INSTANCE_KEYS), ...(componentTree && { componentTree: componentTree.map(nodeJson) }) });
}

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const str = (value: unknown) => (typeof value === "string" ? value : "");
/** The `.liquid` file text of a code element, exactly as `siteFiles` writes it. */
export const codeFileText = (node: ComponentNode): string => joinSectionFile({ source: str(node.props.source), css: str(node.props.css), schema: node.props.schema });

/** The same for a header or footer: null too when it draws the theme's own file, whose text is that file's. */
const ownChromeNode = (instance: SectionInstance): ComponentNode | null => {
  const node = chromeCodeNode(instance);
  return node && themeFileOf(node) === null ? node : null;
};

/** The code element a section's own `.liquid` file is made from; null for a tree, and for a section that draws a shared file. */
function ownCodeNode(instance: SectionInstance | null | undefined): ComponentNode | null {
  const node = codeSectionNode(instance?.componentTree);
  return node && themeFileOf(node) === null ? node : null;
}

const contentOf = (instance: SectionInstance, code: ComponentNode | null): Pick<SiteFile, "kind" | "text"> =>
  code ? { kind: "liquid", text: codeFileText(code) } : { kind: "json", text: sectionJson(withoutThemeFiles({ header: instance, pages: [] }).header) };

const sharedSectionText = ({ source, css, schema }: ThemeSection): string => joinSectionFile({ source, css: css ?? "", schema });

/** The files of a theme that its pages share (F-148). */
function themeFiles(theme: ThemeFiles): SiteFile[] {
  const file = (id: string, path: string, text: string): SiteFile => ({ id, path, kind: path.endsWith(".liquid") ? "liquid" : path.endsWith(".css") ? "css" : "json", title: null, text });
  const byName = <T>(files: Record<string, T>) => Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1));
  // The words by name: the database keeps no order of its own.
  return [
    file("layout", "layout/theme.liquid", theme.layout ?? DEFAULT_THEME_LAYOUT),
    file("settings-schema", "config/settings_schema.json", toJson(theme.settings.schema)),
    file("settings-data", "config/settings_data.json", toJson(theme.settings.values)),
    file("words:ar", "locales/ar.json", toJson(Object.fromEntries(byName(theme.words.ar)))),
    file("words:en", "locales/en.json", toJson(Object.fromEntries(byName(theme.words.en)))),
    file("css", "assets/theme.css", theme.css),
    ...byName(theme.sections).map(([name, section]) => file(sectionFileId(name), `sections/${name}.liquid`, sharedSectionText(section))),
    ...byName(theme.snippets).map(([name, source]) => file(snippetFileId(name), `snippets/${name}.liquid`, source)),
  ];
}

/** Every file of the draft: the theme and its shared files, the parts, the pages in order, then My Blocks. */
export function siteFiles(draft: SiteDraft): SiteFile[] {
  const files: SiteFile[] = [
    {
      id: "theme",
      path: "theme/theme.json",
      kind: "json",
      title: null,
      text: toJson(inOrder(draft.designSystem, ["colors", "typography", "spacing", "motion"])),
    },
    ...(draft.theme ? themeFiles(draft.theme) : []),
  ];
  for (const part of ["header", "footer"] as const) {
    const instance = draft[part];
    if (!instance) continue;
    const content = contentOf(instance, ownChromeNode(instance));
    files.push({ id: part, path: `parts/${part}.${content.kind}`, title: null, ...content });
  }
  // The original card is part of each list's own section; it has a file only once it is code.
  const card = findCodeCard(draft.pages).node;
  if (card) files.push({ id: "card", path: "parts/product-card.liquid", kind: "liquid", title: null, text: codeFileText(card) });

  const pageFolder = folder();
  for (const page of draft.pages) {
    const dir = `pages/${pageFolder(page.isHome ? "home" : page.slug)}`;
    const fileName = folder();
    for (const section of page.content.sections) {
      const code = codeSectionNode(section.componentTree);
      const { title, slug } = sectionNames(section, code, draft.defaultLocale);
      const content = contentOf(section, ownCodeNode(section));
      files.push({
        id: pageFileId(page.id, section.id),
        path: `${dir}/${fileName(slug)}.${content.kind}`,
        title,
        ...(isSectionHidden(section) && { hidden: true }),
        ...content,
      });
    }
  }

  const blockName = folder();
  for (const block of draft.blocks) {
    const content = contentOf(block.instance, codeSectionNode(block.instance.componentTree));
    files.push({ id: blockFileId(block.id), path: `blocks/${blockName(fileSlug(block.name))}.${content.kind}`, title: { ar: block.name, en: block.name }, ...content });
  }
  return files;
}

/** The versions of a draft, from the numbers it was read with. */
export function siteVersions(draft: SiteDraft, read: { pages: Record<string, number>; chromeVersion: number; designVersion: number }): SiteVersions {
  const card = findCodeCard(draft.pages).node;
  return { ...read, blocks: Object.fromEntries(draft.blocks.map((block) => [block.id, block.updatedAt])), card: card ? cardVersion(card.props) : null };
}

// ---------------------------------------------------------------------------
// Back into the draft
// ---------------------------------------------------------------------------

/** What one file changes, for the service that saves it. */
export type SiteFileChange =
  | { type: "theme"; designSystem: DesignSystem }
  | { type: "chrome"; part: ChromePartKey; instance: SectionInstance }
  | { type: "card"; code: CodeProps }
  | { type: "page"; pageId: string; sectionIndex: number; content: PageContent }
  | { type: "block"; blockId: string; instance: SectionInstance }
  /** Some of the theme's shared files. */
  | { type: "files"; files: ThemeChange };

/** A section file's text into a code element's props, keeping what the file doesn't hold. The server passes the full check. `snippets`: those the code may draw. */
export type CodeFromFile = (file: string, rest: { name?: unknown; settings?: unknown; blocks?: unknown }, snippets?: ReadonlySet<string>) => { props: CodeProps; issues: (CodeIssue & { field?: string })[] };

/** Splits the file and reports its block and schema JSON problems; the server's `codeNodeFromFile` also checks the code itself. */
const splitOnly: CodeFromFile = (file, rest) => {
  const { issues, ...parts } = splitSectionFile(file);
  return { props: { ...rest, ...parts }, issues };
};

export type ApplyFileResult =
  | { success: true; change: SiteFileChange }
  | { success: false; error: "not_found" }
  | { success: false; error: "invalid_content"; issues: CodeIssue[] };

/**
 * One file's text back into the draft it came from (the inverse of
 * `siteFiles`). The section keeps its id whatever the text says. Issues carry
 * lines and columns of the file, at most `MAX_FILE_ISSUES` of them. `stored`:
 * the store wrote this text, so it has no size limit (a save can make a text
 * longer, never its content).
 */
export function applyFile(draft: SiteDraft, fileId: string, text: string, options: { codeFromFile?: CodeFromFile; stored?: boolean } = {}): ApplyFileResult {
  const ref = parseFileId(fileId);
  const codeFromFile = options.codeFromFile ?? splitOnly;
  const tooLarge = options.stored ? null : fileTooLarge(text);
  const theme = draft.theme ?? null;
  const snippets = theme ? new Set(Object.keys(theme.snippets)) : undefined;

  const code = (node: ComponentNode): { props: CodeProps } | { issues: CodeIssue[] } => {
    if (tooLarge) return { issues: [tooLarge] };
    const { name, settings, blocks } = node.props;
    const result = codeFromFile(text, { name, settings, blocks }, snippets);
    return result.issues.length ? { issues: issuesInFile(text, result.issues) } : { props: result.props };
  };
  const section = (current: SectionInstance, node: ComponentNode | null): { instance: SectionInstance } | { issues: CodeIssue[] } => {
    if (node) {
      const built = code(node);
      return "issues" in built ? built : { instance: withCodeProps(current, built.props)! };
    }
    if (tooLarge) return { issues: [tooLarge] };
    const parsed = parseJson(text);
    if ("issue" in parsed) return { issues: [parsed.issue] };
    const { id: _id, ...rest } = parsed.value;
    const checked = sectionInstanceSchema.safeParse({ ...rest, id: current.id });
    return checked.success ? { instance: checked.data } : { issues: schemaIssues(text, checked.error.issues) };
  };
  const invalid = (issues: CodeIssue[]): ApplyFileResult => ({ success: false, error: "invalid_content", issues });

  /** One shared file as a theme change. `at`: where its text is in the change, for the schema's problems. */
  const shared = (change: unknown, at: readonly string[]): ApplyFileResult => {
    const checked = themeChangeSchema.safeParse(change);
    if (checked.success) return { success: true, change: { type: "files", files: checked.data } };
    return invalid(schemaIssues(ref?.type === "snippet" || ref?.type === "css" || ref?.type === "layout" ? "" : text, checked.error.issues.map((issue) => ({ ...issue, path: issue.path.slice(at.length) }))));
  };

  switch (ref?.type) {
    case "section": {
      const current = theme && Object.hasOwn(theme.sections, ref.name) ? theme.sections[ref.name] : undefined;
      if (!current) break;
      if (tooLarge) return invalid([tooLarge]);
      const { props, issues } = codeFromFile(text, {}, snippets);
      if (issues.length) return invalid(issuesInFile(text, issues));
      const { source, css, schema } = props as Partial<ThemeSection>;
      return shared({ sections: { [ref.name]: { source: source ?? "", ...(css && { css }), schema: schema ?? {} } } }, ["sections", ref.name]);
    }
    case "snippet":
      if (!theme || !Object.hasOwn(theme.snippets, ref.name)) break;
      return tooLarge ? invalid([tooLarge]) : shared({ snippets: { [ref.name]: text } }, ["snippets", ref.name]);
    case "layout": {
      if (!theme) break;
      const problem = tooLarge ?? layoutParts(text).issue;
      return problem ? invalid([problem]) : shared({ layout: text }, ["layout"]);
    }
    case "css":
      if (!theme) break;
      return tooLarge ? invalid([tooLarge]) : shared({ css: text }, ["css"]);
    case "settings-schema":
    case "settings-data":
    case "words": {
      if (!theme) break;
      if (tooLarge) return invalid([tooLarge]);
      const parsed = parseJson(text, undefined, ref.type === "settings-schema");
      if ("issue" in parsed) return invalid([parsed.issue]);
      if (ref.type === "words") return shared({ words: { [ref.locale]: parsed.value } }, ["words", ref.locale]);
      const key = ref.type === "settings-schema" ? "schema" : "values";
      return shared({ settings: { ...theme.settings, [key]: parsed.value } }, ["settings", key]);
    }
    case "theme": {
      if (tooLarge) return invalid([tooLarge]);
      const parsed = parseJson(text);
      if ("issue" in parsed) return invalid([parsed.issue]);
      const checked = designSystemSchema.safeParse(parsed.value);
      return checked.success ? { success: true, change: { type: "theme", designSystem: checked.data } } : invalid(schemaIssues(text, checked.error.issues));
    }
    case "header":
    case "footer": {
      const current = draft[ref.type];
      if (!current) break;
      const built = section(current, ownChromeNode(current));
      return "issues" in built ? invalid(built.issues) : { success: true, change: { type: "chrome", part: ref.type, instance: built.instance } };
    }
    case "card": {
      const card = findCodeCard(draft.pages).node;
      if (!card) break;
      const built = code(card);
      return "issues" in built ? invalid(built.issues) : { success: true, change: { type: "card", code: built.props } };
    }
    case "page": {
      const page = draft.pages.find((p) => p.id === ref.pageId);
      const sectionIndex = page?.content.sections.findIndex((s) => s.id === ref.sectionId) ?? -1;
      if (!page || sectionIndex < 0) break;
      const current = page.content.sections[sectionIndex]!;
      const built = section(current, ownCodeNode(current));
      if ("issues" in built) return invalid(built.issues);
      const sections = page.content.sections.map((s, i) => (i === sectionIndex ? built.instance : s));
      return { success: true, change: { type: "page", pageId: page.id, sectionIndex, content: { ...page.content, sections } } };
    }
    case "block": {
      const block = draft.blocks.find((b) => b.id === ref.blockId);
      if (!block) break;
      const built = section(block.instance, ownCodeNode(block.instance));
      return "issues" in built ? invalid(built.issues) : { success: true, change: { type: "block", blockId: block.id, instance: built.instance } };
    }
  }
  return { success: false, error: "not_found" };
}

// ---------------------------------------------------------------------------
// The values of a code file's fields
// ---------------------------------------------------------------------------

/** What the seller fills in: a code element's settings and blocks, without its code. */
export type CodeValues = { settings: unknown; blocks: unknown };

/** The code element a `.liquid` file is made from, or that a page's section draws a shared file with; null for any other file. */
export function codeNodeOfFile(draft: SiteDraft, fileId: string): ComponentNode | null {
  const ref = parseFileId(fileId);
  switch (ref?.type) {
    case "header":
    case "footer":
      return chromeFileNode(chromeFromFile(ref.type, draft[ref.type], draft.theme)) ?? chromeCodeNode(draft[ref.type]);
    case "card":
      return findCodeCard(draft.pages).node;
    case "page":
      return codeSectionNode(draft.pages.find((p) => p.id === ref.pageId)?.content.sections.find((s) => s.id === ref.sectionId)?.componentTree);
    case "block":
      return codeSectionNode(draft.blocks.find((b) => b.id === ref.blockId)?.instance.componentTree);
    default:
      return null;
  }
}

export const codeValuesOf = (node: ComponentNode): CodeValues => ({ settings: node.props.settings ?? {}, blocks: node.props.blocks ?? [] });

/** New values in a code file's element, its code untouched; null when the file isn't code (any more). */
export function applyCodeValues(draft: SiteDraft, fileId: string, values: CodeValues): SiteFileChange | null {
  const ref = parseFileId(fileId);
  const node = codeNodeOfFile(draft, fileId);
  if (!ref || !node) return null;
  const code: CodeProps = { ...node.props, settings: values.settings, blocks: values.blocks };
  switch (ref.type) {
    case "header":
    case "footer": {
      const part = draft[ref.type]!;
      // A theme's file keeps only its values on the part.
      const instance = chromeFromFile(ref.type, part, draft.theme) ? setChromeFileValues(part, readChromeFileValues({ props: { [CHROME_FILE_VALUES_PROP]: values } })) : withCodeProps(part, code)!;
      return { type: "chrome", part: ref.type, instance };
    }
    case "card":
      return { type: "card", code };
    case "page": {
      const { content } = draft.pages.find((p) => p.id === ref.pageId)!;
      const sectionIndex = content.sections.findIndex((s) => s.id === ref.sectionId);
      const sections = content.sections.map((s, i) => (i === sectionIndex ? withCodeProps(s, code)! : s));
      return { type: "page", pageId: ref.pageId, sectionIndex, content: { ...content, sections } };
    }
    case "block":
      return { type: "block", blockId: ref.blockId, instance: withCodeProps(draft.blocks.find((b) => b.id === ref.blockId)!.instance, code)! };
    default:
      return null;
  }
}

/** A draft whose sections and saved blocks hold the code of the shared files they draw. */
export function withSharedFiles<T extends SiteDraft>(draft: T): T {
  if (!draft.theme) return draft;
  const instances = withThemeFiles({ pages: [{ content: { sections: draft.blocks.map((block) => block.instance) } }], theme: draft.theme }).pages[0]!.content.sections;
  return { ...withThemeFiles(draft), blocks: draft.blocks.map((block, index) => ({ ...block, instance: instances[index]! })) };
}

/** The same draft without that code, for the way to the browser, which fills it in again: Classic's is in it once per section otherwise. */
export function withoutSharedFiles<T extends SiteDraft>(draft: T): T {
  if (!draft.theme) return draft;
  const instances = withoutThemeFiles({ pages: [{ content: { sections: draft.blocks.map((block) => block.instance) } }] }).pages[0]!.content.sections;
  return { ...withoutThemeFiles(draft), blocks: draft.blocks.map((block, index) => ({ ...block, instance: instances[index]! })) };
}

/** The draft with one change in it, as its service will store it. `makeId`: ids of product cards the change adds. */
export function draftWithChange(draft: SiteDraft, change: SiteFileChange, makeId: MakeId): SiteDraft {
  // A changed shared file changes in every section that draws it, and a changed section may draw another file.
  return withSharedFiles(changedDraft(draft, change, makeId));
}

function changedDraft(draft: SiteDraft, change: SiteFileChange, makeId: MakeId): SiteDraft {
  switch (change.type) {
    case "theme":
      return { ...draft, designSystem: change.designSystem };
    case "chrome":
      return { ...draft, [change.part]: change.instance };
    case "page":
      return { ...draft, pages: draft.pages.map((p) => (p.id === change.pageId ? { ...p, content: change.content } : p)) };
    case "card":
      // The card has a copy in every product list of every page.
      return { ...draft, pages: draft.pages.map((p) => ({ ...p, content: replaceCards(p.content, change.code, makeId).content })) };
    case "block":
      return { ...draft, blocks: draft.blocks.map((b) => (b.id === change.blockId ? { ...b, instance: change.instance } : b)) };
    case "files":
      return { ...draft, ...(draft.theme && { theme: applyThemeChange(draft.theme, change.files) }) };
  }
}

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

/** Why this text can't be a file at all: it is over `MAX_SITE_FILE_BYTES`. Null when it isn't. */
export function fileTooLarge(text: string): CodeIssue | null {
  // A character is one byte at least: a huge text is refused without measuring it.
  const size = text.length > MAX_SITE_FILE_BYTES ? text.length : new TextEncoder().encode(text).length;
  if (size <= MAX_SITE_FILE_BYTES) return null;
  const kb = (length: number) => `${Math.ceil(length / 1024)} KB`;
  const detail = `${kb(size)} > ${kb(MAX_SITE_FILE_BYTES)}`;
  return { code: "too_large", message: `This file is too big: ${detail}.`, params: { detail }, line: 1, column: 1 };
}

/** Far more values, levels or elements than a section can have: refused before the schema looks at each one. */
function oversized(value: Record<string, unknown>, maxValues: number): Pick<SiteConfigIssue, "code" | "message" | "path"> | null {
  let values = 0;
  const stack: [value: unknown, depth: number][] = [[value, 1]];
  while (stack.length) {
    const [current, depth] = stack.pop()!;
    if (!current || typeof current !== "object") continue;
    if (depth > MAX_JSON_DEPTH) return { code: "too_deep", message: `nesting > ${MAX_JSON_DEPTH}`, path: [] };
    const children = Object.values(current);
    values += children.length;
    if (values > maxValues) return { code: "too_large", message: `> ${maxValues} values`, path: [] };
    for (const child of children) stack.push([child, depth + 1]);
  }
  let elements = 0;
  const lists: unknown[] = [value.componentTree];
  while (lists.length) {
    const list = lists.pop();
    if (!Array.isArray(list)) continue;
    elements += list.length;
    for (const node of list) lists.push((node as { children?: unknown } | null)?.children);
  }
  return elements > MAX_NODES_PER_SECTION ? { code: "tree_too_large", message: `> ${MAX_NODES_PER_SECTION} elements`, path: ["componentTree"] } : null;
}

/** One JSON object (`list`: a list), or why the text isn't one (also far too many values or levels, before a schema looks at them). */
export function parseJson(text: string, maxValues = MAX_JSON_VALUES, list = false): { value: Record<string, unknown> } | { issue: CodeIssue } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const { offset, message } = describeJsonError(error, text);
    return { issue: { code: "json_invalid", message: `This file's JSON is invalid: ${message}.`, params: { detail: message }, ...positionAt(text, offset ?? 0) } };
  }
  if (list && !Array.isArray(value)) return { issue: { code: "json_not_list", message: "This file must hold one JSON list: [ … ].", line: 1, column: 1 } };
  if (!list && (!value || typeof value !== "object" || Array.isArray(value))) {
    return { issue: { code: "json_not_object", message: "This file must hold one JSON object: { … }.", line: 1, column: 1 } };
  }
  const refused = oversized(value as Record<string, unknown>, maxValues);
  return refused ? { issue: jsonIssues(text, [refused])[0]! } : { value: value as Record<string, unknown> };
}

/** The first `MAX_FILE_ISSUES` as file issues, then how many more there are. Only those are placed in the text. */
function limited<T>(issues: readonly T[], place: (shown: readonly T[]) => CodeIssue[]): CodeIssue[] {
  const count = issues.length - MAX_FILE_ISSUES;
  if (count <= 0) return place(issues);
  return [...place(issues.slice(0, MAX_FILE_ISSUES)), { code: "more_issues", message: `${count} more problems.`, params: { count } }];
}

/** A list of problems as this file shows it: the host's preview of a code file gives every one. */
export const limitIssues = (issues: readonly CodeIssue[]): CodeIssue[] => limited(issues, (shown) => [...shown]);

/** Code issues with their positions in the file (a check positions them in the stored template or stylesheet). */
export function issuesInFile(file: string, issues: readonly (CodeIssue & { field?: string })[]): CodeIssue[] {
  const positions = sectionFilePositions(file);
  return limited(issues, (shown) =>
    shown.map(({ field, ...issue }) => {
      if (issue.line === undefined || (field !== "source" && field !== "css")) return issue;
      const at = field === "css" ? positions.fromCss(issue.line, issue.column ?? 1) : positions.fromSource(issue.line, issue.column ?? 1);
      return { ...issue, ...at };
    }),
  );
}

type JsonPath = readonly (string | number)[];

export const schemaIssues = (text: string, issues: readonly { path: PropertyKey[]; message: string }[]): CodeIssue[] =>
  limited(issues, (shown) => jsonIssues(text, shown.map(({ message, path }) => ({ code: "invalid_schema", message, path: path.map((p) => (typeof p === "number" ? p : String(p))) }))));

/** `path: null`: not about a value of this text. */
function jsonIssues(text: string, issues: readonly { code: string; message: string; path: JsonPath | null; where?: string }[]): CodeIssue[] {
  const position = positionsIn(text);
  const offsets = jsonPathOffsets(text, issues.map(({ path }) => path ?? []));
  return issues.map(({ code, message, path, where = path?.join(".") }, index) => ({
    code,
    message,
    params: { detail: message, ...(where && { path: where }) },
    ...(path && position(offsets[index]!)),
  }));
}

/**
 * The validator's issues as file issues. `within`: the path of this file's
 * section in what was validated. An issue somewhere else in the page (another
 * section is broken, or the page has too much code) has no position.
 */
export function validatorIssues(file: Pick<SiteFile, "kind" | "text">, issues: readonly SiteConfigIssue[], within: readonly (string | number)[] = []): CodeIssue[] {
  return limited(issues, (shown) =>
    jsonIssues(
      file.kind === "json" ? file.text : "",
      shown.map(({ code, detail, message, path }) => {
        const inside = file.kind === "json" && path.length >= within.length && within.every((key, i) => path[i] === key);
        return { code: detail ?? code, message, ...(inside ? { path: path.slice(within.length) } : { path: null, where: path.join(".") }) };
      }),
    ),
  );
}

/**
 * The validator's issues of a save of theme files as this file's own. An issue
 * in another file, or about all of them together, says where and has no position.
 */
export function themeIssues(fileId: string, text: string, issues: readonly SiteConfigIssue[]): CodeIssue[] {
  const ref = parseFileId(fileId);
  const at: readonly string[] =
    ref?.type === "section" ? ["theme", "sections", ref.name] : ref?.type === "snippet" ? ["theme", "snippets", ref.name] : ref?.type === "css" || ref?.type === "layout" ? ["theme", ref.type] : ["theme", "settings"];
  const positions = sectionFilePositions(text);
  return limited(issues, (shown) =>
    shown.map(({ code, detail, message, path, line, column = 1 }) => {
      const inside = at.every((key, i) => path[i] === key);
      const place = !inside || line === undefined ? {} : ref?.type !== "section" ? { line, column } : path[at.length] === "css" ? positions.fromCss(line, column) : positions.fromSource(line, column);
      return { code: detail ?? code, message, params: { detail: message, ...(!inside && { path: path.slice(1).join(".") }) }, ...place };
    }),
  );
}

type PathNode = { at: number; next: Map<string, PathNode> };

/**
 * Where the value at each path starts in a valid JSON text: the deepest part
 * of the path that is there. One pass over the text, however many paths.
 */
export function jsonPathOffsets(json: string, paths: readonly JsonPath[]): number[] {
  const root: PathNode = { at: 0, next: new Map() };
  for (const path of paths) {
    let node = root;
    for (const key of path) {
      const name = String(key);
      if (!node.next.has(name)) node.next.set(name, { at: -1, next: new Map() });
      node = node.next.get(name)!;
    }
  }

  let i = 0;
  const space = () => {
    // Space, tab and line breaks are all the white space JSON has.
    while (json.charCodeAt(i) <= 32) i++;
  };
  /** Moves past the string at `i`. */
  const string = () => {
    i++;
    while (i < json.length && json[i] !== '"') i += json[i] === "\\" ? 2 : 1;
    i++;
  };
  /** Moves past the value at `i`. */
  const skip = () => {
    let depth = 0;
    do {
      space();
      const ch = json[i];
      if (ch === '"') string();
      else {
        if (ch === "{" || ch === "[") depth++;
        else if (ch === "}" || ch === "]") depth--;
        else if (ch !== "," && ch !== ":") {
          while (i < json.length && !/[\s,:{}[\]"]/.test(json[i]!)) i++;
          continue;
        }
        i++;
      }
    } while (depth > 0 && i < json.length);
  };
  /** Moves past the value at `i`, noting where the wanted values in it start. Only as deep as the longest path. */
  const visit = (wanted: PathNode) => {
    const open = json[i];
    if (!wanted.next.size || (open !== "{" && open !== "[")) return skip();
    i++;
    for (let index = 0; ; index++) {
      space();
      if (i >= json.length || json[i] === "}" || json[i] === "]") {
        i++;
        return;
      }
      const at = i;
      let name = String(index);
      if (open === "{") {
        string();
        name = JSON.parse(json.slice(at, i)) as string;
        space();
        i++; // ":"
        space();
      }
      const next = wanted.next.get(name);
      if (next) {
        next.at = at;
        visit(next);
      } else skip();
      space();
      if (json[i] === ",") i++;
    }
  };
  space();
  root.at = i;
  visit(root);

  return paths.map((path) => {
    let node = root;
    for (const key of path) {
      const next = node.next.get(String(key));
      if (!next || next.at < 0) break;
      node = next;
    }
    return node.at;
  });
}
