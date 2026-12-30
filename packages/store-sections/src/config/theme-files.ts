/**
 * A theme's shared files (ROADMAP F-148, design
 * docs/superpowers/specs/2026-12-30-theme-files-classic-design.md): the section
 * files, snippets, words, settings and stylesheet all of a store's pages use.
 *
 * A page's code node names its section file (`props.file`) and holds only its
 * values. `withThemeFiles` puts the file's code into those nodes when a site is
 * read, so everything after it (data loading, drawing, CSS) sees an ordinary
 * code node; `withoutThemeFiles` takes it out before a site is stored. One
 * change to a file is then a change on every page that uses it.
 *
 * Pure and browser-safe. What the Liquid and CSS say is checked in `validate.ts`.
 */
import { z } from "zod";
import type { ComponentNode, PageContent, SectionInstance } from "./schema";

export const THEME_FILE_NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const MAX_THEME_SECTIONS = 80;
export const MAX_THEME_SNIPPETS = 80;
export const MAX_THEME_CSS_BYTES = 32 * 1024;
/** Every file of a theme together, in UTF-8 bytes. */
export const MAX_THEME_BYTES = 800 * 1024;
const MAX_WORDS = 400;
const MAX_FILE = 64 * 1024;

const looseRecord = z.record(z.string(), z.unknown());
const files = <T extends z.ZodType>(value: T, max: number) =>
  z.record(z.string().regex(THEME_FILE_NAME), value).refine((all) => Object.keys(all).length <= max, "too_many_files");

export const themeSectionSchema = z.object({
  source: z.string().max(MAX_FILE),
  css: z.string().max(MAX_THEME_CSS_BYTES).optional(),
  schema: looseRecord,
});
export type ThemeSection = z.output<typeof themeSectionSchema>;

/** `cart.title` → the text. */
const wordsSchema = z
  .record(z.string().regex(/^[a-z0-9_]+(?:\.[a-z0-9_]+){0,4}$/).max(120), z.string().max(1000))
  .refine((all) => Object.keys(all).length <= MAX_WORDS, "too_many_words");

export const themeFilesSchema = z.object({
  version: z.literal(1),
  sections: files(themeSectionSchema, MAX_THEME_SECTIONS).default({}),
  snippets: files(z.string().max(MAX_FILE), MAX_THEME_SNIPPETS).default({}),
  /** `config/settings_schema.json` (setting groups) and `settings_data.json` (their values). */
  settings: z.object({ schema: z.array(looseRecord).max(30), values: looseRecord }).default({ schema: [], values: {} }),
  /** `locales/<language>.json`. */
  words: z.object({ ar: wordsSchema, en: wordsSchema }).default({ ar: {}, en: {} }),
  /** `assets/theme.css`. */
  css: z.string().max(MAX_THEME_CSS_BYTES).default(""),
  /** `layout/theme.liquid` (`theme-layout.ts`); without it, only the header, the page and the footer. */
  layout: z.string().max(MAX_FILE).optional(),
});
export type ThemeFiles = z.output<typeof themeFilesSchema>;

export const isThemeFileName = (value: unknown): value is string => typeof value === "string" && THEME_FILE_NAME.test(value);

/** The section file a code node draws, or null for a node with its own code. */
export const themeFileOf = (node: Pick<ComponentNode, "type" | "props">): string | null => (node.type === "code" && isThemeFileName(node.props.file) ? node.props.file : null);

function mapFileNodes(nodes: readonly ComponentNode[], map: (props: ComponentNode["props"], file: string) => ComponentNode["props"]): ComponentNode[] {
  return nodes.map((node) => {
    const file = themeFileOf(node);
    if (file !== null) return { ...node, props: map(node.props, file) };
    return node.children.length ? { ...node, children: mapFileNodes(node.children, map) } : node;
  });
}

const usesFiles = (nodes: readonly ComponentNode[] | undefined): boolean => (nodes ?? []).some((node) => themeFileOf(node) !== null || usesFiles(node.children));

/** Whether a page has a section that draws one of the theme's files. */
export const drawsThemeFiles = (sections: readonly (SectionInstance | null | undefined)[]): boolean => sections.some((section) => usesFiles(section?.componentTree));

type MapProps = Parameters<typeof mapFileNodes>[1];
const mapSection = <T extends SectionInstance | null | undefined>(section: T, map: MapProps): T =>
  section?.componentTree && usesFiles(section.componentTree) ? { ...section, componentTree: mapFileNodes(section.componentTree, map) } : section;
function mapContent(content: PageContent, map: MapProps): PageContent {
  const injected = content.injectedChildren;
  return {
    ...content,
    sections: content.sections.map((section) => mapSection(section, map)),
    ...(injected && { injectedChildren: Object.fromEntries(Object.entries(injected).map(([key, nodes]) => [key, mapFileNodes(nodes, map)])) }),
  };
}
/** A site config, or an editor's draft of one. */
type SiteParts = { header?: SectionInstance | null; footer?: SectionInstance | null; pages: { content: PageContent }[] };
const mapSite = <T extends SiteParts>(site: T, map: MapProps): T => ({
  ...site,
  header: mapSection(site.header, map),
  footer: mapSection(site.footer, map),
  pages: site.pages.map((page) => ({ ...page, content: mapContent(page.content, map) })),
});

const fill =
  (theme: ThemeFiles): MapProps =>
  ({ source: _source, css: _css, schema: _schema, ...props }, name) => {
    // A file that is gone leaves the node as stored: it draws nothing, and its values wait for the file.
    const file = Object.hasOwn(theme.sections, name) ? theme.sections[name] : undefined;
    return file ? { ...props, source: file.source, ...(file.css && { css: file.css }), schema: file.schema } : props;
  };
const strip: MapProps = ({ source: _source, css: _css, schema: _schema, ...props }) => props;

/** A site with its section files' code in the nodes that name them. Without a theme, the same site. */
export const withThemeFiles = <T extends SiteParts & { theme?: ThemeFiles | null }>(site: T): T => (site.theme ? mapSite(site, fill(site.theme)) : site);
/** The site as it is stored: a node that names a file holds none of its code. */
export const withoutThemeFiles = <T extends SiteParts>(site: T): T => mapSite(site, strip);

/** The same for one page, as the editor loads and saves it. */
export const contentWithThemeFiles = (content: PageContent, theme: ThemeFiles | null | undefined): PageContent => (theme ? mapContent(content, fill(theme)) : content);
export const contentWithoutThemeFiles = (content: PageContent): PageContent => mapContent(content, strip);

/** The names of the section files these sections draw. */
export function themeFilesUsed(sections: readonly (SectionInstance | null | undefined)[]): Set<string> {
  const names = new Set<string>();
  const visit = (nodes: readonly ComponentNode[] | undefined) =>
    nodes?.forEach((node) => {
      const file = themeFileOf(node);
      if (file !== null) names.add(file);
      visit(node.children);
    });
  for (const section of sections) visit(section?.componentTree);
  return names;
}

/** A stored theme (`store_design_systems.theme`), or null when there is none or it can't be read. */
export function storedTheme(value: unknown): ThemeFiles | null {
  if (value == null) return null;
  const parsed = themeFilesSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** One save of theme files: each file given replaces the stored one, `null` removes it; anything left out stays. */
export const themeChangeSchema = z
  .object({
    sections: files(themeSectionSchema.nullable(), MAX_THEME_SECTIONS),
    snippets: files(z.string().max(MAX_FILE).nullable(), MAX_THEME_SNIPPETS),
    settings: themeFilesSchema.shape.settings.unwrap(),
    words: themeFilesSchema.shape.words.unwrap().partial(),
    css: z.string().max(MAX_THEME_CSS_BYTES),
    layout: z.string().max(MAX_FILE),
  })
  .partial();
export type ThemeChange = z.output<typeof themeChangeSchema>;

const mergeFiles = <T>(stored: Record<string, T>, change: Record<string, T | null> | undefined): Record<string, T> =>
  Object.fromEntries(Object.entries({ ...stored, ...change }).filter((entry): entry is [string, T] => entry[1] !== null));

export function applyThemeChange(theme: ThemeFiles, change: ThemeChange): ThemeFiles {
  const layout = change.layout ?? theme.layout;
  return {
    version: 1,
    sections: mergeFiles(theme.sections, change.sections),
    snippets: mergeFiles(theme.snippets, change.snippets),
    settings: change.settings ?? theme.settings,
    words: { ...theme.words, ...change.words },
    css: change.css ?? theme.css,
    ...(layout !== undefined && { layout }),
  };
}
