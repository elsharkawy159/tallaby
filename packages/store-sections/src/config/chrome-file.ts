/**
 * The header and footer as files of the theme (`sections/header.liquid`,
 * `sections/footer.liquid`, ROADMAP F-148). `site.header` and `site.footer`
 * stay stored as they are: they hold what the seller set on the Header & footer
 * page, which the file reads as Liquid's `header` and `footer`
 * (`code/chrome-liquid.ts`), and they are what is drawn when the file can't be.
 *
 * The file's own section settings are kept beside them, on the same instance
 * (`props.fileValues`), a draft until Publish like every header option.
 */
import { chromeCodeNode, CODE_PART_PROP, drawChrome, flushHeaderOnMobile, headerTopBars, isCodePart, withoutTopBars, type ChromePart } from "./header";
import { CHROME_DESIGN_PROP } from "./chrome-design";
import { MENU_LINK_TYPES } from "./chrome-tree";
import type { ComponentNode, SectionInstance } from "./schema";
import { themeFileOf, type ThemeFiles } from "./theme-files";

export const CHROME_FILE_VALUES_PROP = "fileValues";
export const CHROME_PARTS = ["header", "footer"] as const satisfies readonly ChromePart[];
export const isChromePart = (value: unknown): value is ChromePart => value === "header" || value === "footer";

export type ChromeFileValues = { settings: Record<string, unknown>; blocks: Record<string, unknown>[] };

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

/** The values of the file's own settings and blocks; the file's schema cleans them where they are drawn. */
export function readChromeFileValues(instance: Pick<SectionInstance, "props"> | null | undefined): ChromeFileValues {
  const raw = instance?.props[CHROME_FILE_VALUES_PROP];
  const { settings, blocks } = isRecord(raw) ? raw : {};
  return { settings: isRecord(settings) ? settings : {}, blocks: Array.isArray(blocks) ? blocks.filter(isRecord) : [] };
}

/** The part with these values; the prop is dropped when there are none. */
export function setChromeFileValues(instance: SectionInstance, { settings, blocks }: ChromeFileValues): SectionInstance {
  const { [CHROME_FILE_VALUES_PROP]: _, ...props } = instance.props;
  const empty = !Object.keys(settings).length && !blocks.length;
  return { ...instance, props: empty ? props : { ...props, [CHROME_FILE_VALUES_PROP]: { settings, blocks } } };
}

/** The code node a theme's header or footer is drawn with. */
export const chromeFileNodeId = (part: ChromePart) => `theme-${part}`;

/**
 * Whether the stored part itself draws the theme's file (`props.file` on its
 * code node), as a flagship theme's does: its header takes its menu and words
 * from the file's own settings, kept on that node.
 */
export const namesChromeFile = (part: ChromePart, stored: SectionInstance | null | undefined): boolean => {
  const node = chromeCodeNode(stored);
  return node !== null && themeFileOf(node) === part;
};

/** Marks a header or footer whose own design is drawn, not the theme's file: a ready-made design the seller picked, or one the AI redrew. */
export const OWN_DESIGN_PROP = "ownDesign";
export const hasOwnDesign = (instance: SectionInstance | null | undefined): boolean => instance?.props[OWN_DESIGN_PROP] === true;
export function withOwnDesign(instance: SectionInstance, own = true): SectionInstance {
  const { [OWN_DESIGN_PROP]: _, ...props } = instance.props;
  return { ...instance, props: own ? { ...props, [OWN_DESIGN_PROP]: true } : props };
}

/**
 * Whether an edit changed the part's look itself, which a theme file never
 * shows: its elements or their styles. Words and menu links are not a look:
 * the file reads those.
 */
export function chromeRedrawn(before: SectionInstance, after: SectionInstance): boolean {
  const look = (nodes: readonly ComponentNode[]): unknown[] => nodes.filter((node) => !MENU_LINK_TYPES.has(node.type)).map(({ children, props: _, ...node }) => [node, look(children)]);
  const of = ({ componentTree, customCss }: SectionInstance) => JSON.stringify([look(componentTree ?? []), customCss ?? ""]);
  return of(before) !== of(after);
}

/** All that drawing the two parts, and what the layout puts around them, needs of a theme. */
export type ChromeFiles = Pick<ThemeFiles, "sections" | "layout">;
/** Only the theme's header, footer and layout files, for a browser that needs no other; null without them. */
export function chromeFilesOf(theme: ThemeFiles | null | undefined): ChromeFiles | null {
  const own = CHROME_PARTS.filter((part) => theme && Object.hasOwn(theme.sections, part));
  if (!own.length && theme?.layout === undefined) return null;
  return { sections: Object.fromEntries(own.map((part) => [part, theme!.sections[part]!])), ...(theme!.layout !== undefined && { layout: theme!.layout }) };
}

/**
 * The part as its theme file draws it; null when the theme has no such file, or
 * the seller replaced the part with code (F-119) or a design of their own, which wins.
 * Marked as code, so `drawChrome` adds to it only what it adds to any code
 * footer: the Tallaby credit and the app button.
 */
export function chromeFromFile(part: ChromePart, stored: SectionInstance | null | undefined, theme: ChromeFiles | null | undefined): SectionInstance | null {
  const file = theme && Object.hasOwn(theme.sections, part) ? theme.sections[part] : undefined;
  if (!file || !stored || isCodePart(stored) || hasOwnDesign(stored)) return null;
  const { source, css, schema } = file;
  const code: ComponentNode = {
    id: chromeFileNodeId(part),
    type: "code",
    props: { apiVersion: 1, file: part, source, ...(css !== undefined && { css }), schema, ...readChromeFileValues(stored) },
    children: [],
  };
  return {
    id: stored.id,
    sectionId: "custom-section",
    version: 1,
    // The footer's own colours reach the rows drawn after it.
    props: { [CODE_PART_PROP]: true, ...(part === "footer" && stored.props[CHROME_DESIGN_PROP] !== undefined && { [CHROME_DESIGN_PROP]: stored.props[CHROME_DESIGN_PROP] }) },
    componentTree: [{ id: `${code.id}-section`, type: "section", props: {}, style: { paddingTop: 0, paddingBottom: 0 }, children: [code] }],
  };
}

/**
 * Whether a theme's header or footer file draws the light/dark switch whatever
 * the seller chose. One that asks `header.theme_switch` follows their option.
 */
export const themeFilesDrawSwitch = (theme: ChromeFiles | null | undefined): boolean =>
  CHROME_PARTS.some((part) => {
    const source = theme && Object.hasOwn(theme.sections, part) ? theme.sections[part]!.source : "";
    return /\{%-?\s*store_element\s+['"]theme_switch['"]/.test(source) && !source.includes(`${part}.theme_switch`);
  });

/** The code element of a part drawn from its theme file (`chromeFromFile`). */
export const chromeFileNode = (instance: SectionInstance | null | undefined): ComponentNode | null => instance?.componentTree?.[0]?.children.find((node) => CHROME_PARTS.some((part) => chromeFileNodeId(part) === node.id)) ?? null;

/** On a preview's code element only: the stored part its Liquid reads as `header` or `footer`. Never saved. */
const STORED_PART = "storedPart";
export type ChromeDraft = { part: ChromePart; instance: SectionInstance };
/** What a preview of this element must send with it; null for any other element. */
export function chromeDraftOf(node: Pick<ComponentNode, "id" | "props">): ChromeDraft | null {
  const part = CHROME_PARTS.find((key) => chromeFileNodeId(key) === node.id);
  return part && isRecord(node.props[STORED_PART]) ? { part, instance: node.props[STORED_PART] as SectionInstance } : null;
}

/**
 * The header or footer as an editor or a preview draws it: the theme's file
 * when it has one, else the stored part. `above`: page sections the seller
 * moved above a header that is drawn from its file.
 */
export function previewChrome(part: ChromePart, stored: SectionInstance | null, files: ChromeFiles | null | undefined, opts: Parameters<typeof drawChrome>[2]): { instance: SectionInstance | null; above: SectionInstance | null } {
  const current = (part === "header" ? flushHeaderOnMobile(stored) : stored) ?? null;
  const own = current && (part === "header" ? withoutTopBars(current) : current);
  const file = chromeFromFile(part, own, files);
  const root = file?.componentTree?.[0];
  if (!file || !root) return { instance: drawChrome(current, part, opts) ?? null, above: null };
  const children = root.children.map((node) => ({ ...node, props: { ...node.props, [STORED_PART]: own } }));
  return { instance: drawChrome({ ...file, componentTree: [{ ...root, children }] }, part, opts) ?? null, above: part === "header" ? headerTopBars(current!) : null };
}
