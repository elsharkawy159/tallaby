/**
 * Converted parts of a pasted page as page sections (ROADMAP F-119e, F-119g):
 * Drag & Drop and UI Blocks put them on a page the same way. Pure.
 */
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import { codeSection } from "@workspace/lib/store-sites/blocks";

/** One converted part of a pasted page: what its `code` element holds, and the id its preview was made for. */
export type ImportedPart = { nodeId: string; props: Record<string, unknown> };

/**
 * A section per part. Each `code` element keeps the id its preview was made
 * for, unless one of `used` (the store's sections) already has it.
 */
export function importedSections(parts: readonly ImportedPart[], used: readonly (SectionInstance | null)[], makeNodeId: () => string, makeSectionId: () => string): SectionInstance[] {
  const taken = new Set<string>();
  const visit = (nodes: readonly ComponentNode[] | undefined) => {
    for (const node of nodes ?? []) {
      taken.add(node.id);
      visit(node.children);
    }
  };
  for (const instance of used) visit(instance?.componentTree);
  return parts.map((part) => {
    const instance = codeSection(part.props, makeNodeId);
    const id = taken.has(part.nodeId) ? makeNodeId() : part.nodeId;
    taken.add(id);
    return { ...instance, id: makeSectionId(), componentTree: instance.componentTree!.map((root) => ({ ...root, children: root.children.map((code) => ({ ...code, id })) })) };
  });
}
