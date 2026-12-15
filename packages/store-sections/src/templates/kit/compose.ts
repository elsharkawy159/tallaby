/**
 * Kit sections are built at build time, not at render time: the Liquid
 * renderer blocks `include`/`render`/`section`/`sections` and caps a section
 * file at 64 KB, so shared code is shared by TypeScript composition. A kit
 * section is `{ markup, css, schema }` (file at most 64 KB, stylesheet at most
 * 32 KB, `MAX_CODE_CSS_BYTES`); `composeSection` joins it into the
 * one-file format and checks it, so a bad section fails a test, not a publish.
 */
import { blockedCodeIssues, normalizeCodeNodeProps, utf8Length, MAX_CODE_SOURCE_BYTES, type CodeNodeProps } from "../../code/code-node";
import { normalizeBlocks } from "../../code/section-schema";
import { joinSectionFile, splitSectionFile } from "../../code/section-file";
import type { SectionInstance } from "../../config/schema";
import { liquidSection } from "../_liquid";
import { sectionStyleParts, type SectionStyleSpec } from "./section-style";

/** The JSON of a `{% schema %}` block; `code/section-schema.ts` validates it. */
export type SectionSchemaInput = { name: string | { ar: string; en: string }; settings?: unknown[]; blocks?: unknown[]; [key: string]: unknown };

/**
 * `style` says where the shared section style settings (background, space,
 * width; `./section-style.ts`) act: omitted for a body section whose content
 * sits in one `.wrap`, a `SectionStyleSpec` when it lives elsewhere, `false`
 * for the header, the footer and popups (no style settings).
 */
export type KitSection = { markup: string; css: string; schema: SectionSchemaInput; style?: SectionStyleSpec | false };

/** `sectionStyle: false` composes without the shared style settings (Tallaby Classic's captured v11 build, `CLAUDE.md` rule 12). */
export type ComposeOptions = { sectionStyle?: boolean };

/** The section with the shared style settings, wrapper and CSS added (`./section-style.ts`); unchanged when it takes none. */
export function withSectionStyle(section: KitSection): KitSection {
  const parts = sectionStyleParts(section.style, section.markup);
  if (!parts) return section;
  return {
    ...section,
    markup: `${parts.prefix}${section.markup}${parts.suffix}`,
    css: `${section.css}\n${parts.css}`,
    schema: { ...section.schema, settings: [...(section.schema.settings ?? []), ...parts.settings] },
  };
}

/** Tags the renderer refuses, caught here so the author sees it at build time. */
const BLOCKED_TAG = /\{%-?\s*(include|render|section|sections|layout|content_for|javascript|form|paginate)\b/;

export function composeSection(input: KitSection, options: ComposeOptions = {}): string {
  const section = options.sectionStyle === false ? input : withSectionStyle(input);
  const blockedTag = BLOCKED_TAG.exec(section.markup);
  if (blockedTag) throw new Error(`Kit section uses the blocked {% ${blockedTag[1]} %} tag.`);

  const file = joinSectionFile({ source: section.markup, css: section.css, schema: section.schema });
  if (utf8Length(file) > MAX_CODE_SOURCE_BYTES) throw new Error(`Kit section is ${Math.ceil(utf8Length(file) / 1024)} KB; the limit is 64 KB.`);

  const split = splitSectionFile(file);
  const normalized = normalizeCodeNodeProps({ ...split, settings: {} });
  const issues = [...split.issues, ...blockedCodeIssues(normalized.props), ...normalized.issues];
  if (issues.length) throw new Error(`Invalid kit section: ${issues.map((issue) => issue.message).join("; ")}`);
  return file;
}

/** A setting value as a theme writes it: text in both languages (or one string for both), a link, a photo, a toggle, a list source. */
export type KitSettings = Readonly<Record<string, unknown>>;
/** A block as a theme writes it: its type and settings. Its id is `<type>-<n>` (n counts blocks of that type from 1), so a build is stable. */
export type KitBlock = { type: string; settings?: KitSettings };

/** The stable id of the n-th (from 0) block of a type in a section. */
export const kitBlockId = (type: string, n: number): string => `${type}-${n + 1}`.slice(-40);

/**
 * `kitSections("noura")("hero", section, { heading })` gives the section instance `noura-hero`;
 * `blocks` are its blocks (FAQ questions, header links), with stable ids.
 */
export function kitSections(key: string, options: ComposeOptions = {}): (id: string, section: KitSection, settings?: KitSettings, blocks?: readonly KitBlock[]) => SectionInstance {
  const place = liquidSection(key);
  return (id, section, settings = {}, blocks = []) => {
    const instance = place(id, composeSection(section, options), settings);
    if (blocks.length) {
      const props = instance.componentTree![0]!.children[0]!.props as CodeNodeProps;
      const seen = new Map<string, number>();
      const withIds = blocks.map((block) => {
        const n = seen.get(block.type) ?? 0;
        seen.set(block.type, n + 1);
        return { id: kitBlockId(block.type, n), type: block.type, settings: block.settings ?? {} };
      });
      props.blocks = normalizeBlocks(props.schema, withIds);
      if (props.blocks.length !== blocks.length) throw new Error(`Invalid ${key} section: ${id} has a block type its schema does not list`);
    }
    return instance;
  };
}
