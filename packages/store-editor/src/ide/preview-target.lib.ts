/**
 * What the Code Editor's preview draws for the open file (ROADMAP F-119f,
 * code-blocks design §7.2). Pure.
 *
 * - A `.liquid` file: its own section (or the first product list, for the
 *   product card), with the unsaved text drawn by the host (`live`).
 * - A `.json` file: the page it is on, with the unsaved section in it once its
 *   JSON parses and passes the same validation and cleaning a save does.
 *   Until then the saved page stays (`stale`).
 * - A page's list (`templates/`): the page, in the list's order.
 * - The theme's layout file: the home page inside it.
 * - A theme's shared section or snippet (F-148): the first section of the site
 *   that draws it; its stylesheet, settings and words: the whole page with them.
 */
import { themeFileOf, validatePageContent, type ComponentNode, type DesignSystem, type SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { CHROME_PARTS, applyThemeChange, chromeCodeNode, chromeDraftOf, chromeFileNode, namesChromeFile, previewChrome, withOwnDesign, type ChromeFiles } from "@workspace/store-sections/config";
import { storeSectionRegistry, withStoreHeroBanners } from "@workspace/store-sections/render";
import { codeSection, findCodeCard, productLists, type CodeProps } from "@workspace/lib/store-sites/blocks";
import { applyFile, codeFileText, parseFileId, siteFiles, validatorIssues, withSectionHidden, type SiteDraft, type SiteDraftPage } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView, CodePreviewInput } from "../adapter.types";
import { readBlocks, readSettings } from "../code/code-file.lib";
import { applyTemplate, templatePageId } from "./ide-paths.lib";
import type { IdeBuffer } from "./ide-sync.lib";

export type PreviewFile = Pick<IdeBuffer, "id" | "kind" | "text">;

/** The code element whose unsaved text the host draws. */
export type LiveCode = { kind: "node" | "card"; nodeId: string; file: string; settings: unknown; blocks: unknown; /** The open file, when it is not this code but one it is drawn with. */ unsaved?: CodePreviewInput["unsaved"]; /** The header or footer a theme file draws. */ chrome?: CodePreviewInput["chrome"] };

export type PreviewTarget = {
  /** The page drawn or the page the section is on; null for a saved block. */
  page: SiteDraftPage | null;
  sections: SectionInstance[];
  header: SectionInstance | null;
  footer: SectionInstance | null;
  designSystem: DesignSystem;
  /** The theme's header, footer and layout files, with the open one's text. */
  theme: ChromeFiles | null;
  live: LiveCode | null;
  /** One section on its own, or the whole page it is on. */
  alone: boolean;
  /** A whole page is drawn: scroll to this section. */
  focusSectionId?: string;
  /** Problems found here, without the server (`.json` files only). */
  issues: CodeIssueView[];
  /** The unsaved text can't be drawn, so the saved one is. */
  stale: boolean;
};

const ALLOWED = storeSectionRegistry.allowedSections();

const liveCode = (node: ComponentNode, buffer: PreviewFile, kind: LiveCode["kind"] = "node"): LiveCode => ({
  kind,
  nodeId: node.id,
  file: buffer.text,
  settings: readSettings(node.props.settings),
  blocks: readBlocks(node.props.blocks),
});

/** Whether a source draws this snippet, itself or through another one. */
function drawsSnippet(source: string, name: string, snippets: Readonly<Record<string, string>>, seen: ReadonlySet<string> = new Set()): boolean {
  return [...source.matchAll(/\brender\s+["']([a-z0-9_-]+)["']/g)].some(([, used]) => used === name || (!seen.has(used!) && Object.hasOwn(snippets, used!) && drawsSnippet(snippets[used!]!, name, snippets, new Set([...seen, used!]))));
}

/** The home page as the storefront opens it: the Store banner of Website › Design wins in its hero. */
const homeSections = (page: SiteDraftPage, banners: readonly string[] | null): SectionInstance[] =>
  page.isHome && banners ? [...withStoreHeroBanners(page.content.sections, banners)] : page.content.sections;

/** The card is drawn with the newest products: the list's own choice may hold none. */
const newestProducts = (nodes: ComponentNode[]): ComponentNode[] =>
  nodes.map((node) => (node.type === "productList" ? { ...node, props: { ...node.props, source: "newest" } } : { ...node, children: newestProducts(node.children) }));

/**
 * The settings a theme file is drawn with on its own: a new store has sold
 * nothing, so its best sellers are its newest products here, as for the card.
 */
function withNewest(live: LiveCode, schema: unknown): LiveCode {
  const defs = (schema as { settings?: unknown } | null)?.settings;
  const settings = readSettings(live.settings);
  const swapped = (Array.isArray(defs) ? (defs as { type?: unknown; id?: unknown; default?: unknown }[]) : []).flatMap((def) => {
    if (def?.type !== "product_list" || typeof def.id !== "string") return [];
    const value = readSettings(Object.hasOwn(settings, def.id) ? settings[def.id] : def.default);
    return value.source === "best-sellers" ? [[def.id, { ...value, source: "newest" }] as const] : [];
  });
  return swapped.length ? { ...live, settings: { ...settings, ...Object.fromEntries(swapped) } } : live;
}

/** One unsaved section as a save would keep it, or why it wouldn't. Nothing is drawn without this check and cleaning. */
function checkedSection(buffer: PreviewFile, instance: SectionInstance): { section: SectionInstance | null; issues: CodeIssueView[] } {
  const result = validatePageContent({ sections: [instance] }, { allowedSections: ALLOWED });
  if (result.success) return { section: result.data.sections[0]!, issues: [] };
  return { section: null, issues: validatorIssues(buffer, result.issues, ["sections", 0]) };
}

/** A page as the draft has it, with the header and footer. */
export const pageTarget = (draft: SiteDraft, page: SiteDraftPage | null, banners: readonly string[] | null = null): PreviewTarget => ({
  page,
  sections: page ? homeSections(page, banners) : [],
  header: draft.header,
  footer: draft.footer,
  designSystem: draft.designSystem,
  theme: draft.theme ?? null,
  live: null,
  alone: false,
  issues: [],
  stale: false,
});

export function previewTarget(draft: SiteDraft, buffer: PreviewFile | null, banners: readonly string[] | null = null): PreviewTarget {
  const home = draft.pages.find((page) => page.isHome) ?? draft.pages[0] ?? null;
  const wholePage = (page: SiteDraftPage | null): PreviewTarget => pageTarget(draft, page, banners);
  // On its own a hidden section still shows: this is where the seller works on it.
  const alone = (sections: SectionInstance[], live: LiveCode | null, page: SiteDraftPage | null): PreviewTarget => ({
    ...wholePage(page),
    sections: sections.map((section) => withSectionHidden(section, false)),
    header: null,
    footer: null,
    live,
    alone: true,
  });

  const listOf = buffer && templatePageId(buffer.id);
  if (buffer && listOf) {
    const page = draft.pages.find((p) => p.id === listOf) ?? null;
    const applied = page && applyTemplate(draft, page.id, buffer.text);
    if (!page || !applied) return wholePage(home);
    return "issues" in applied ? { ...wholePage(page), issues: applied.issues, stale: true } : wholePage({ ...page, content: applied.content });
  }

  const ref = buffer && parseFileId(buffer.id);
  if (!buffer || !ref) return wholePage(home);

  const { theme } = draft;
  if (theme && ref.type === "layout") {
    const applied = applyFile(draft, buffer.id, buffer.text);
    if (applied.success && applied.change.type === "files") return { ...wholePage(home), theme: applyThemeChange(theme, applied.change.files) };
    return { ...wholePage(home), issues: !applied.success && applied.error === "invalid_content" ? applied.issues : [], stale: true };
  }
  if (theme && (ref.type === "section" || ref.type === "snippet" || ref.type === "css" || ref.type === "settings-schema" || ref.type === "settings-data" || ref.type === "words")) {
    // The home page first: the page a seller knows best.
    const placed = [...(home ? [home] : []), ...draft.pages].flatMap((page) => page.content.sections.flatMap((section) => {
      const node = codeSectionNode(section.componentTree);
      const name = node && themeFileOf(node);
      return node && name ? [{ page, section, node, name }] : [];
    }));
    if (ref.type !== "section" && ref.type !== "snippet") {
      const first = placed[0];
      const target = wholePage(first?.page ?? home);
      const saved = siteFiles(draft).find((file) => file.id === buffer.id)?.text === buffer.text;
      let unsaved: CodePreviewInput["unsaved"];
      if (ref.type === "css") unsaved = saved ? undefined : { css: buffer.text };
      else {
        const applied = applyFile(draft, buffer.id, buffer.text);
        if (!applied.success) return { ...target, issues: applied.error === "invalid_content" ? applied.issues : [], stale: true };
        const { settings, words } = applied.change.type === "files" ? applied.change.files : {};
        if (!saved) unsaved = settings ? { settings } : words && { words };
      }
      return first ? { ...target, live: { ...liveCode(first.node, { ...buffer, text: codeFileText(first.node) }), ...(unsaved && { unsaved }) } } : target;
    }
    const { name, type } = ref as Extract<typeof ref, { name: string }>;
    const isSection = type === "section";
    // The header or footer, or one of its snippets: drawn with what the seller set in it.
    for (const part of CHROME_PARTS) {
      // Also while the store shows a design of its own: this is the file being worked on.
      const stored = draft[part] && withOwnDesign(draft[part], false);
      const own = namesChromeFile(part, stored) ? chromeCodeNode(stored) : null;
      const node = own ?? chromeFileNode(previewChrome(part, stored, theme, { translated: false, hasLogo: false }).instance);
      const chrome = node && !own ? chromeDraftOf(node) : null;
      if (!node || (!own && !chrome) || (isSection ? name !== part : placed.some((at) => drawsSnippet(String(at.node.props.source ?? ""), name, theme.snippets)) || !drawsSnippet(theme.sections[part]!.source, name, theme.snippets))) continue;
      const code = isSection ? liveCode(node, buffer) : { ...liveCode(node, { ...buffer, text: codeFileText(node) }), unsaved: { snippet: { name, text: buffer.text } } };
      return { ...alone([], { ...code, ...(chrome && { chrome }) }, home), [part]: stored };
    }
    const found = placed.find((at) => (isSection ? at.name === name : drawsSnippet(String(at.node.props.source ?? ""), name, theme.snippets)));
    const own = isSection ? theme.sections[name] : undefined;
    if (isSection && !own) return wholePage(home);
    // On no page yet: drawn by itself, as it would be when it is added to one.
    const schema = (own?.schema ?? { name }) as { default?: { blocks?: unknown }; presets?: { blocks?: unknown }[] };
    const section = found?.section ?? codeSection({ apiVersion: 1, name, source: own?.source ?? `{% render '${name}' %}`, schema, settings: {}, blocks: readBlocks(schema.default?.blocks ?? schema.presets?.[0]?.blocks) } as CodeProps, () => "preview-code");
    const node = codeSectionNode(section.componentTree)!;
    const live = isSection ? liveCode(node, buffer) : { ...liveCode(node, { ...buffer, text: codeFileText(node) }), unsaved: { snippet: { name, text: buffer.text } } };
    return alone([section], withNewest(live, node.props.schema), found?.page ?? null);
  }

  if (buffer.kind === "liquid") {
    if (ref.type === "header" || ref.type === "footer") {
      const part = draft[ref.type];
      const node = chromeCodeNode(part);
      return node ? { ...alone([], liveCode(node, buffer), home), [ref.type]: part } : wholePage(home);
    }
    if (ref.type === "card") {
      const node = findCodeCard(draft.pages).node;
      for (const page of [...(home ? [home] : []), ...draft.pages]) {
        const section = page.content.sections.find((s) => productLists({ sections: [s] }).length > 0);
        if (node && section) return alone([{ ...section, componentTree: newestProducts(section.componentTree!) }], liveCode(node, buffer, "card"), page);
      }
      return wholePage(home);
    }
    const page = ref.type === "page" ? (draft.pages.find((p) => p.id === ref.pageId) ?? null) : null;
    const section = ref.type === "page" ? page?.content.sections.find((s) => s.id === ref.sectionId) : ref.type === "block" ? draft.blocks.find((b) => b.id === ref.blockId)?.instance : undefined;
    const node = codeSectionNode(section?.componentTree);
    return section && node ? alone([section], liveCode(node, buffer), page) : wholePage(page ?? home);
  }

  const applied = applyFile(draft, buffer.id, buffer.text);
  const change = applied.success ? applied.change : null;
  const issues = !applied.success && applied.error === "invalid_content" ? applied.issues : [];

  if (ref.type === "theme") {
    const target = wholePage(home);
    return change?.type === "theme" ? { ...target, designSystem: change.designSystem } : { ...target, issues, stale: true };
  }
  if (ref.type === "header" || ref.type === "footer") {
    const target = wholePage(home);
    const checked = change?.type === "chrome" ? checkedSection(buffer, change.instance) : { section: null, issues };
    return checked.section ? { ...target, [ref.type]: checked.section } : { ...target, issues: checked.issues, stale: true };
  }
  if (ref.type === "block") {
    const block = draft.blocks.find((b) => b.id === ref.blockId);
    const checked = change?.type === "block" ? checkedSection(buffer, change.instance) : { section: null, issues };
    const section = checked.section ?? block?.instance;
    return { ...alone(section ? [section] : [], null, null), issues: checked.issues, stale: !checked.section };
  }
  if (ref.type !== "page") return wholePage(home);

  const page = draft.pages.find((p) => p.id === ref.pageId) ?? null;
  const target: PreviewTarget = { ...wholePage(page), focusSectionId: ref.sectionId };
  const checked = change?.type === "page" ? checkedSection(buffer, change.content.sections[change.sectionIndex]!) : { section: null, issues };
  if (!checked.section || !page) return { ...target, issues: checked.issues, stale: true };
  const sections = page.content.sections.map((s) => (s.id === ref.sectionId ? checked.section! : s));
  return { ...target, sections: homeSections({ ...page, content: { ...page.content, sections } }, banners) };
}
