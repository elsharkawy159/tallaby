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
