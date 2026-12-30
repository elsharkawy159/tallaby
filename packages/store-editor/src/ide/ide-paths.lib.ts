/**
 * The Code Editor's folders (ROADMAP F-119j), the ones theme developers know:
 *
 *   assets/     theme.css
 *   blocks/     saved blocks
 *   config/     theme.json, and the theme's own settings
 *   layout/     theme.liquid: what is around every page
 *   locales/    the theme's words, one file per language; the store's main one is `.default`
 *   sections/   the header, the footer and every page's sections; with a theme's
 *               own header.liquid, header-group.json holds what the seller set in it
 *   snippets/   product-card.liquid, and the theme's small shared parts
 *   templates/  one list per page: its sections, in order; customers/ holds sign-in and account
 *
 * With shared theme files (F-148) a section drawn from one has no file of its
 * own: its values are in its page's list, beside the file's name.
 *
 * Pure. Only names and places differ from `siteFiles`: ids and texts are the
 * same, and a theme ZIP keeps its own folders, so older ZIPs still work.
 */
import { pageKindOf, themeFileOf, type PageContent, type SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { codeSection, withCodeProps } from "@workspace/lib/store-sites/blocks";
import { positionAt, type CodeIssue } from "@workspace/store-sections/code-issues";
import { isSectionHidden, jsonPathOffsets, pageFileId, parseFileId, parseJson, sectionFileSlug, siteFiles, withSectionHidden, type SiteDraft, type SiteDraftPage, type SiteFile } from "@workspace/lib/store-sites/site-files";

const TEMPLATE = "template:";
export const templateFileId = (pageId: string) => `${TEMPLATE}${pageId}`;
/** The page whose list this file is; null for any other file. */
export const templatePageId = (fileId: string): string | null => (fileId.startsWith(TEMPLATE) ? fileId.slice(TEMPLATE.length) : null);

/** Files whose names theme developers know under another name than our page kind. */
const KIND_NAMES: Partial<Record<string, string>> = { "not-found": "404", login: "customers/login", account: "customers/account" };
export const isProductPage = (page: Pick<SiteDraftPage, "slug" | "isHome" | "kind">) => !page.isHome && (page.kind === "product" || page.slug === "product");
function templateName(page: Pick<SiteDraftPage, "slug" | "isHome" | "kind">): string {
  if (page.isHome) return "index";
  if (isProductPage(page)) return "product";
  const kind = pageKindOf(page.kind);
  return kind === "page" ? `page.${page.slug}` : (KIND_NAMES[kind] ?? kind);
}

/** The shared file a section is drawn from, with the node that holds its values. */
function sharedFile(section: SectionInstance) {
  const node = codeSectionNode(section.componentTree);
  const name = node && themeFileOf(node);
  return node && name ? { node, name } : null;
}

/**
 * A name for every page section, unique in the one folder they share. Two with
 * the same name are told apart by their ids and not by their order, so moving
 * a section never renames a file.
 */
function sectionNames(draft: SiteDraft): Map<string, string> {
  const used = new Set(["header", "footer", "header-group", "footer-group", "own-header", "own-footer", ...Object.keys(draft.theme?.sections ?? {})]);
  const names = new Map<string, string>();
  for (const page of draft.pages) {
    const sections = [...page.content.sections].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const section of sections) {
      if (sharedFile(section)) continue;
      const base = sectionFileSlug(section, draft.defaultLocale) || "section";
      let name = base;
      for (let n = 2; used.has(name); n++) name = `${base}-${n}`;
      used.add(name);
      names.set(pageFileId(page.id, section.id), name);
    }
  }
  return names;
}

const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Every file of the draft where the Code Editor shows it. */
export function ideFiles(draft: SiteDraft): SiteFile[] {
  const names = sectionNames(draft);
  const shared = new Set(draft.pages.flatMap((page) => page.content.sections.flatMap((section) => (sharedFile(section) ? pageFileId(page.id, section.id) : []))));
  const own = siteFiles(draft).filter((file) => !shared.has(file.id));
  const files = own.map((file): SiteFile => {
    switch (parseFileId(file.id)?.type) {
      case "theme":
        return { ...file, path: "config/theme.json" };
      case "words":
        return file.id === `words:${draft.defaultLocale}` ? { ...file, path: `locales/${draft.defaultLocale}.default.json` } : file;
      case "header":
      case "footer": {
        const inTheme = Object.hasOwn(draft.theme?.sections ?? {}, file.id);
        return { ...file, path: !inTheme ? `sections/${baseOf(file.path)}` : file.kind === "json" ? `sections/${file.id}-group.json` : `sections/own-${file.id}.liquid` };
      }
      case "card":
        // A theme may have a product card of its own.
        return { ...file, path: `snippets/${draft.theme?.snippets["product-card"] === undefined ? "" : "drag-drop-"}${baseOf(file.path)}` };
      case "page":
        return { ...file, path: `sections/${names.get(file.id)}.${file.kind}` };
      default:
        return file;
    }
  });
  const fileNames = new Map(files.map((file) => [file.id, baseOf(file.path)]));
  const templates = draft.pages.map(
    (page): SiteFile => ({
      id: templateFileId(page.id),
      path: `templates/${templateName(page)}.json`,
      kind: "json",
      title: null,
      text: `${JSON.stringify(
        {
          sections: page.content.sections.map((section) => {
            const from = sharedFile(section);
            const hidden = isSectionHidden(section) && { hidden: true };
            if (!from) return { file: fileNames.get(pageFileId(page.id, section.id)), ...hidden };
            return { id: section.id, file: `${from.name}.liquid`, ...hidden, settings: from.node.props.settings ?? {}, ...(Array.isArray(from.node.props.blocks) && from.node.props.blocks.length > 0 && { blocks: from.node.props.blocks }) };
          }),
        },
        null,
        2,
      )}\n`,
    }),
  );
  return [...files, ...templates];
}

const NEW_ID = /^[A-Za-z0-9_-]{1,64}$/;
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * A page after its list was edited: its sections in the new order, hidden or
 * shown. A section with a file of its own must be named once, so a slip never
 * deletes it. One drawn from a shared file is all in the list: it can be added
 * with a new `id`, changed and taken out here. Null when the page is gone.
 */
export function applyTemplate(draft: SiteDraft, pageId: string, text: string): { content: PageContent } | { issues: CodeIssue[] } | null {
  const page = draft.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const parsed = parseJson(text);
  if ("issue" in parsed) return { issues: [parsed.issue] };

  const issue = (detail: string, path: (string | number)[]): { issues: CodeIssue[] } => ({
    issues: [{ code: "template_sections", message: `Each section of this page must be listed once: ${detail}.`, params: { detail }, ...positionAt(text, jsonPathOffsets(text, [path])[0] ?? 0) }],
  });
  const extra = Object.keys(parsed.value).find((key) => key !== "sections");
  if (extra) return issue(extra, [extra]);
  const list = parsed.value.sections;
  if (!Array.isArray(list)) return issue("sections", ["sections"]);

  const theme = draft.theme;
  const names = sectionNames(draft);
  const kinds = new Map(siteFiles(draft).map((file) => [file.id, file.kind]));
  const left = new Map<string, SectionInstance>(
    page.content.sections.flatMap((section) => {
      if (sharedFile(section)) return [];
      const id = pageFileId(page.id, section.id);
      return [[`${names.get(id)}.${kinds.get(id)}`, section] as const];
    }),
  );
  const stored = new Map(page.content.sections.map((section) => [section.id, section]));
  const ids = new Set<string>();
  const sections: PageContent["sections"] = [];
  for (const [index, item] of list.entries()) {
    const { file, hidden = false, ...rest } = isRecord(item) ? item : {};
    if ("id" in rest) {
      const { id, settings = {}, blocks = [], ...unknown } = rest;
      const at = (key: string) => issue(`sections.${index}.${key}`, ["sections", index, key]);
      const wrong = Object.keys(unknown)[0];
      if (wrong) return at(wrong);
      const before = typeof id === "string" ? stored.get(id) : undefined;
      // A new id is the section's for good, so saving the list twice adds it once.
      if (typeof id !== "string" || ids.has(id) || (before ? !sharedFile(before) : !NEW_ID.test(id))) return at("id");
      const name = typeof file === "string" && file.endsWith(".liquid") ? file.slice(0, -".liquid".length) : "";
      const from = theme && Object.hasOwn(theme.sections, name) ? theme.sections[name]! : null;
      if (!from) return at("file");
      if (!isRecord(settings)) return at("settings");
      if (!Array.isArray(blocks) || !blocks.every(isRecord)) return at("blocks");
      if (typeof hidden !== "boolean") return at("hidden");
      ids.add(id);
      const props = { ...(before && sharedFile(before)!.node.props), file: name, source: from.source, css: from.css, schema: from.schema, settings, blocks };
      if (props.css === undefined) delete props.css;
      const section = before ? withCodeProps(before, props)! : { ...codeSection(props, () => `${id.slice(0, 59)}-code`), id };
      sections.push(isSectionHidden(section) === hidden ? section : withSectionHidden(section, hidden));
      continue;
    }
    const section = typeof file === "string" ? left.get(file) : undefined;
    if (!section) return issue(typeof file === "string" ? file : `sections.${index}`, ["sections", index]);
    if (typeof hidden !== "boolean" || Object.keys(rest).length) return issue(`sections.${index}`, ["sections", index]);
    left.delete(file as string);
    // Left as it is otherwise: a section can be hidden on one device only.
    sections.push(isSectionHidden(section) === hidden ? section : withSectionHidden(section, hidden));
  }
  if (left.size) return issue([...left.keys()].join(", "), ["sections"]);
  return { content: { ...page.content, sections } };
}

/** A file name as typed ("Sale badge.liquid") into one a theme can have ("sale-badge"). */
export const themeFileNameFrom = (typed: string): string =>
  typed.trim().toLowerCase().replace(/\.liquid$/, "").replace(/[^a-z0-9_-]+/g, "-").replace(/^[-_]+|[-_]+$/g, "");
/** `name-copy`, `name-copy-2`… : the first that is free. */
export function freeFileName(name: string, taken: Readonly<Record<string, unknown>>): string {
  const base = `${name.replace(/-copy(-\d+)?$/, "")}-copy`;
  let free = base;
  for (let n = 2; Object.hasOwn(taken, free); n++) free = `${base}-${n}`;
  return free;
}
