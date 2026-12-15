/**
 * Section-only editing (ROADMAP F-146c, spec 2026-12-15-liquid-only-editor
 * §5.3): every Liquid section (one `code` element in a section root: library
 * entries, Liquid template sections, the seller's own code sections and
 * converted ones) is edited as one unit. A click anywhere in it, a store
 * element drawn inside its code included, selects the section; its settings
 * and blocks are edited in the inspector or by the AI. Tree sections keep
 * element editing. Pure.
 */
import { isLiquidSection, type PageContent, type SectionInstance } from "@workspace/store-sections";
import type { Selection } from "../state/editor.store";

export function isSectionOnly(instance: SectionInstance | null | undefined): boolean {
  return Boolean(instance) && isLiquidSection(instance!);
}

type Source = { content: Pick<PageContent, "sections">; header: SectionInstance | null; footer: SectionInstance | null };

const instanceOf = (selection: NonNullable<Selection>, source: Source): SectionInstance | null =>
  selection.target === "page" ? (source.content.sections.find((s) => s.id === selection.sectionId) ?? null) : source[selection.target];

/**
 * The selection as the editor keeps it: inside a section-only section, the
 * section itself (an element or part id is dropped; `focusSetting` is kept).
 * Anything else is returned as it is.
 */
export function sectionLevel<S extends Selection>(selection: S, source: Source): S {
  if (!selection || (!selection.nodeId && !selection.part)) return selection;
  if (!isSectionOnly(instanceOf(selection, source))) return selection;
  const { nodeId: _nodeId, part: _part, ...section } = selection;
  void _nodeId;
  void _part;
  return section as S;
}

/** A `data-setting` mark (F-146d): `<setting id>`, or `<block id>.<setting id>` inside a block loop. */
const SETTING_MARK = /^(?:([A-Za-z0-9_-]{1,40})\.)?([a-z][a-z0-9_]{0,39})$/;

/** The setting a mark names; null for anything else (the marks sit in seller-editable code). */
export function parseSettingMark(mark: string | null | undefined): { blockId?: string; settingId: string } | null {
  const match = mark ? SETTING_MARK.exec(mark) : null;
  if (!match) return null;
  return match[1] ? { blockId: match[1], settingId: match[2]! } : { settingId: match[2]! };
}

type MarkedElement = { closest(selector: string): MarkedElement | null; getAttribute(name: string): string | null; parentElement: MarkedElement | null };

/**
 * The nearest element under the pointer that shows a setting (`data-setting`)
 * inside `section` (the section's frame element), with its mark; marks with
 * a value that names no setting are skipped. Null outside a mark.
 */
export function settingMarkAt<E extends MarkedElement>(target: E | null, section: { contains(node: E): boolean } | null): { element: E; mark: string } | null {
  let element = target?.closest("[data-setting]") as E | null;
  while (element && section?.contains(element)) {
    const mark = element.getAttribute("data-setting");
    if (parseSettingMark(mark)) return { element, mark: mark! };
    element = element.parentElement?.closest("[data-setting]") as E | null;
  }
  return null;
}
