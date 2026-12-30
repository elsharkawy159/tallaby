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
import { CODE_PART_PROP, isCodePart, type ChromePart } from "./header";
import { CHROME_DESIGN_PROP } from "./chrome-design";
import type { ComponentNode, SectionInstance } from "./schema";
import type { ThemeFiles } from "./theme-files";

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
 * The part as its theme file draws it; null when the theme has no such file, or
 * the seller replaced the part with code of their own (F-119), which wins.
 * Marked as code, so `drawChrome` adds to it only what it adds to any code
 * footer: the Tallaby credit and the app button.
 */
export function chromeFromFile(part: ChromePart, stored: SectionInstance | null | undefined, theme: ThemeFiles | null | undefined): SectionInstance | null {
  const file = theme && Object.hasOwn(theme.sections, part) ? theme.sections[part] : undefined;
  if (!file || !stored || isCodePart(stored)) return null;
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
