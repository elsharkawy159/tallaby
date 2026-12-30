/**
 * The folders of a theme ZIP (ROADMAP F-148): the ones the Code Editor shows
 * (`ide-paths.lib.ts`) and theme developers know.
 *
 *   assets/theme.css
 *   config/     settings_schema.json, settings_data.json, theme.json; parts.json
 *   layout/theme.liquid
 *   locales/    ar.default.json, en.json (the store's main language is the default)
 *   sections/   the shared files; header-group.json, footer-group.json
 *   snippets/
 *   templates/  one list per page: index, product, cart, 404, page.<address>, customers/login…
 *
 * `theme-package.lib.ts` reads and writes a package as `pages/` and `parts/`,
 * the folders of ZIPs from before (they still open). These two functions turn
 * one into the other at the edges. A list holds the values of every section
 * drawn from a shared file; any other section keeps a file of its own beside
 * the list, in `<page>.sections/`. Pure.
 */
import { pageKindOf, type PageKind, type SectionInstance, type SiteLocale } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { isThemeFileName, themeFileOf } from "@workspace/store-sections/config";
import { codeSection, withCodeProps, type CodeProps } from "./blocks.lib";
import { isSectionHidden, withSectionHidden } from "./site-files.lib";

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json => value !== null && typeof value === "object" && !Array.isArray(value);
const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const readJson = (text: string): Json | null => {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
};

/** Page kinds whose list has another name than the kind. */
const KIND_FILES: Partial<Record<PageKind, string>> = { "not-found": "404", login: "customers/login", account: "customers/account" };
/** The list of a page, without `templates/` and `.json`. */
export function templateFileName(page: { slug: string; isHome: boolean; kind?: PageKind }): string {
  if (page.isHome) return "index";
  const kind = page.slug === "product" ? "product" : pageKindOf(page.kind);
  return kind === "page" ? `page.${page.slug}` : (KIND_FILES[kind] ?? kind);
}
/** The page a list is for; null for a name that is no page of ours. */
function pageOfTemplate(name: string): Json | null {
  if (name === "index") return { isHome: true };
  const [, slug] = /^page\.([a-z0-9][a-z0-9-]{0,99})$/.exec(name) ?? [];
  if (slug) return { slug };
  const kind = (Object.entries(KIND_FILES).find(([, file]) => file === name)?.[0] ?? name) as PageKind;
  return !Object.hasOwn(KIND_FILES, name) && pageKindOf(kind) === kind && kind !== "page" ? { kind } : null;
}

/** Fixed files: here, and in a package of `theme-package.lib.ts`. The first name is the one written. */
const FIXED: readonly (readonly [string, string])[] = [
  ["config/theme.json", "theme/theme.json"],
  ["config/parts.json", "parts/_parts.json"],
  ["sections/header-group.json", "parts/header.json"],
  ["sections/footer-group.json", "parts/footer.json"],
  ["sections/header.json", "parts/header.json"],
  ["sections/footer.json", "parts/footer.json"],
  ["sections/own-header.liquid", "parts/header.liquid"],
  ["sections/own-footer.liquid", "parts/footer.liquid"],
  ["snippets/drag-drop-product-card.liquid", "parts/product-card.liquid"],
  ["locales/ar.default.json", "locales/ar.json"],
  ["locales/en.default.json", "locales/en.json"],
];
const LIST = /^templates\/((?:customers\/)?[a-z0-9][a-z0-9.-]*)\.json$/;
const OWN_SECTION = /^templates\/((?:customers\/)?[a-z0-9][a-z0-9.-]*)\.sections\/([A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(?:liquid|json))$/;

/** Whether a path of a ZIP is one of these folders' files (the shared files aside, which have one name everywhere). */
export function isThemeFolderFile(path: string): boolean {
  const page = LIST.exec(path)?.[1] ?? OWN_SECTION.exec(path)?.[1];
  return page !== undefined ? pageOfTemplate(page) !== null : FIXED.some(([name]) => name === path);
}

/** The section a list's entry stands for, as an import builds it. */
const listed = (file: string, settings: unknown, blocks: unknown) => {
  const { id: _id, ...section } = codeSection({ apiVersion: 1, file, settings: settings ?? {}, blocks: blocks ?? [] } as Parameters<typeof codeSection>[0], () => "code") as SectionInstance;
  return section;
};
/** Two sections alike but for their elements' ids and the order of their keys. */
const alike = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => alike(item, b[i]));
  if (!isRecord(a) || !isRecord(b)) return a === b;
  const keys = (value: Json) => Object.keys(value).filter((key) => value[key] !== undefined);
  return keys(a).length === keys(b).length && keys(a).every((key) => (key === "id" && typeof b.id === "string" && "children" in a) || alike(a[key], b[key]));
};

/** Without the phone or tablet spacing that only repeats the usual one. */
function plainSpacing(section: SectionInstance): SectionInstance {
  const [root, ...more] = section.componentTree ?? [];
  if (!root?.breakpointStyles) return section;
  const { breakpointStyles, ...rest } = root;
  const own = Object.entries(breakpointStyles).filter(([, style]) => !Object.entries(style ?? {}).every(([key, value]) => (root.style as Json | undefined)?.[key] === value));
  return { ...section, componentTree: [{ ...rest, ...(own.length > 0 && { breakpointStyles: Object.fromEntries(own) }) }, ...more] };
}

/** An entry with all of a section in it, when that section draws a shared file. */
function listEntry(text: string): Json | null {
  const stored = readJson(text) as SectionInstance | null;
  const node = codeSectionNode(stored?.componentTree);
  const file = node && themeFileOf(node);
  if (!stored || !node || !file) return null;
  const { settings = {}, blocks = [], file: _file, apiVersion: _version, ...props } = node.props;
  const hidden = isSectionHidden(stored);
  const values = { ...(hidden && { hidden }), settings, ...(Array.isArray(blocks) && blocks.length > 0 && { blocks }) };
  // Anything else about it (its spacing, its motion) goes along as `section`, without what the entry says itself.
  const shown = hidden ? withSectionHidden(stored, false) : stored;
  const usual = alike(plainSpacing(shown), plainSpacing(listed(file, settings, blocks) as SectionInstance));
  return { file: `${file}.liquid`, ...values, ...(!usual && { section: withCodeProps(shown, props as CodeProps) }) };
}

/** A package's files (`themePackageFiles`) in the theme's folders. */
export function toThemeFolders(files: Readonly<Record<string, string>>, defaultLocale: SiteLocale): Record<string, string> {
  const out: Record<string, string> = {};
  const written = new Map(FIXED.filter(([name, own], i) => FIXED.findIndex((entry) => entry[1] === own) === i && !(own.startsWith("locales/") && !own.includes(defaultLocale))).map(([name, own]) => [own, name]));
  for (const [path, text] of Object.entries(files)) if (!path.startsWith("pages/")) out[written.get(path) ?? path] = text;
  for (const [path, text] of Object.entries(files)) {
    const dir = /^(pages\/[^/]+)\/_page\.json$/.exec(path)?.[1];
    if (!dir) continue;
    const { slug, isHome, kind, name, showInNav, sections } = readJson(text)!;
    const file = templateFileName({ slug: String(slug), isHome: isHome === true, kind: kind as PageKind | undefined });
    const list = (sections as (Json & { file: string })[]).map(({ file: own, id, ...entry }) => {
      const source = files[`${dir}/${own}`]!;
      const inList = own.endsWith(".json") ? listEntry(source) : null;
      if (inList) return { id, ...inList };
      out[`templates/${file}.sections/${own}`] = source;
      return { id, path: own, ...entry };
    });
    out[`templates/${file}.json`] = toJson({ name, ...(isHome === true && { slug }), ...(pageKindOf(kind as PageKind | undefined) === "page" && isHome !== true && { showInNav }), sections: list });
  }
  return out;
}

/** What `planThemeImport` reads, from a ZIP in these folders or in the ones from before. `pathOf`: the ZIP's own file, for its problems, and whether lines in it are the same. */
export function fromThemeFolders(files: ReadonlyMap<string, string>): { files: Map<string, string>; pathOf: (path: string) => { path: string; sameText: boolean } } {
  const out = new Map<string, string>();
  const from = new Map<string, { path: string; sameText: boolean }>();
  const put = (path: string, text: string, own: string, sameText = true) => {
    out.set(path, text);
    from.set(path, { path: own, sameText });
  };
  for (const [path, text] of files) {
    const own = FIXED.find(([name]) => name === path)?.[1];
    const [, page, section] = OWN_SECTION.exec(path) ?? [];
    if (own) put(own, text, path);
    else if (page && section) put(`pages/${page.replace(/[^a-z0-9-]/g, "-")}/${section}`, text, path);
    else if (!LIST.test(path)) put(path, text, path);
  }
  for (const [path, text] of files) {
    const name = LIST.exec(path)?.[1];
    const page = name && pageOfTemplate(name);
    if (!name || !page) continue;
    const dir = `pages/${name.replace(/[^a-z0-9-]/g, "-")}`;
    const list = readJson(text);
    // Not JSON, or not a list: the import says what is wrong, in this very text.
    if (!list || !Array.isArray(list.sections)) {
      put(`${dir}/_page.json`, text, path);
      continue;
    }
    const sections = list.sections.filter(isRecord).map((entry, index) => {
      const { file, path: ownFile, settings, blocks, section, hidden, ...rest } = entry;
      if (typeof ownFile === "string") return { file: ownFile, ...rest, ...(settings !== undefined && { settings }), ...(blocks !== undefined && { blocks }), ...(section !== undefined && { section }) };
      const shared = typeof file === "string" && file.endsWith(".liquid") ? file.slice(0, -".liquid".length) : "";
      // A name nobody has is reported as a missing file.
      if (!isThemeFileName(shared)) return { file: String(file).slice(0, 120), ...rest };
      // The entry's own file and values win over what `section` holds.
      const own = isRecord(section) && Array.isArray(section.componentTree) ? (section as SectionInstance) : null;
      const node = own && codeSectionNode(own.componentTree);
      const framed = node && withCodeProps(own, { ...node.props, apiVersion: 1, file: shared, settings: settings ?? {}, blocks: blocks ?? [] } as CodeProps);
      const built = withSectionHidden(framed || ({ ...listed(shared, settings, blocks), id: "x" } as SectionInstance), hidden === true);
      const { id: _id, ...whole } = built as Json;
      const json = `${String(index + 1).padStart(3, "0")}-${shared}.json`;
      put(`${dir}/${json}`, toJson(whole), path, false);
      return { file: json, ...rest };
    });
    const { name: names, slug, showInNav } = list;
    put(`${dir}/_page.json`, toJson({ ...(page.isHome === true && typeof slug === "string" && { slug }), ...page, name: names, showInNav, sections }), path, false);
  }
  return { files: out, pathOf: (path) => from.get(path) ?? { path, sameText: true } };
}
