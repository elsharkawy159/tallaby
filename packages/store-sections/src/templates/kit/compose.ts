/**
 * Kit sections are built at build time, not at render time: the Liquid
 * renderer blocks `include`/`render`/`section`/`sections` and caps a section
 * file at 64 KB, so shared code is shared by TypeScript composition. A kit
 * section is `{ markup, css, schema }` (file at most 64 KB, stylesheet at most
 * 32 KB, `MAX_CODE_CSS_BYTES`); `composeSection` joins it into the
 * one-file format and checks it, so a bad section fails a test, not a publish.
 */
import { blockedCodeIssues, normalizeCodeNodeProps, utf8Length, MAX_CODE_SOURCE_BYTES } from "../../code/code-node";
import { joinSectionFile, splitSectionFile } from "../../code/section-file";
import type { SectionInstance } from "../../config/schema";
import { liquidSection } from "../_liquid";

/** The JSON of a `{% schema %}` block; `code/section-schema.ts` validates it. */
export type SectionSchemaInput = { name: string | { ar: string; en: string }; settings?: unknown[]; blocks?: unknown[]; [key: string]: unknown };

export type KitSection = { markup: string; css: string; schema: SectionSchemaInput };

/** Tags the renderer refuses, caught here so the author sees it at build time. */
const BLOCKED_TAG = /\{%-?\s*(include|render|section|sections|layout|content_for|javascript|form|paginate)\b/;

export function composeSection(section: KitSection): string {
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

/** `kitSections("noura")("hero", section, { heading })` gives the section instance `noura-hero`. */
export function kitSections(key: string): (id: string, section: KitSection, settings?: Record<string, string>) => SectionInstance {
  const place = liquidSection(key);
  return (id, section, settings = {}) => place(id, composeSection(section), settings);
}
