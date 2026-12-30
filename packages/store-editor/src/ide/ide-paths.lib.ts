/**
 * The Code Editor's folders (ROADMAP F-119j), the ones theme developers know:
 *
 *   blocks/     saved blocks
 *   config/     theme.json
 *   sections/   the header, the footer and every page's sections
 *   snippets/   product-card.liquid
 *   templates/  one list per page: its sections, in order
 *
 * Pure. Only names and places differ from `siteFiles`: ids and texts are the
 * same, and a theme ZIP keeps its own folders, so older ZIPs still work.
 */
import { PRODUCT_PAGE_SLUG, type PageContent } from "@workspace/store-sections";
import { positionAt, type CodeIssue } from "@workspace/store-sections/code-issues";
import { isSectionHidden, jsonPathOffsets, pageFileId, parseFileId, parseJson, sectionFileSlug, siteFiles, withSectionHidden, type SiteDraft, type SiteDraftPage, type SiteFile } from "@workspace/lib/store-sites/site-files";

const TEMPLATE = "template:";
export const templateFileId = (pageId: string) => `${TEMPLATE}${pageId}`;
/** The page whose list this file is; null for any other file. */
export const templatePageId = (fileId: string): string | null => (fileId.startsWith(TEMPLATE) ? fileId.slice(TEMPLATE.length) : null);

const templateName = (page: Pick<SiteDraftPage, "slug" | "isHome">) => (page.isHome ? "index" : page.slug === PRODUCT_PAGE_SLUG ? "product" : `page.${page.slug}`);

/**
 * A name for every page section, unique in the one folder they share. Two with
 * the same name are told apart by their ids and not by their order, so moving
 * a section never renames a file.
 */
function sectionNames(draft: SiteDraft): Map<string, string> {
  const used = new Set(["header", "footer"]);
  const names = new Map<string, string>();
  for (const page of draft.pages) {
    const sections = [...page.content.sections].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const section of sections) {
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
  const files = siteFiles(draft).map((file): SiteFile => {
    switch (parseFileId(file.id)?.type) {
      case "theme":
        return { ...file, path: "config/theme.json" };
      case "header":
      case "footer":
        return { ...file, path: `sections/${baseOf(file.path)}` };
      case "card":
        return { ...file, path: `snippets/${baseOf(file.path)}` };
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
        { sections: page.content.sections.map((section) => ({ file: fileNames.get(pageFileId(page.id, section.id)), ...(isSectionHidden(section) && { hidden: true }) })) },
        null,
        2,
      )}\n`,
    }),
  );
  return [...files, ...templates];
}

/**
 * A page after its list was edited: its sections in the new order, hidden or
 * shown. The list must name each of them once, so a slip never deletes a
 * section. Null when the page is gone.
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

  const names = sectionNames(draft);
  const kinds = new Map(siteFiles(draft).map((file) => [file.id, file.kind]));
  const left = new Map(
    page.content.sections.map((section) => {
      const id = pageFileId(page.id, section.id);
      return [`${names.get(id)}.${kinds.get(id)}`, section];
    }),
  );
  const sections: PageContent["sections"] = [];
  for (const [index, item] of list.entries()) {
    const { file, hidden = false, ...rest } = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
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
