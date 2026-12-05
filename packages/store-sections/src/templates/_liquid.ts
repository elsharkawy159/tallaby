import { normalizeCodeNodeProps } from "../code/code-node";
import { splitSectionFile } from "../code/section-file";
import type { SectionInstance } from "../config/schema";

export function liquidSection(key: string) {
  return function section(id: string, file: string, settings: Record<string, string> = {}): SectionInstance {
    const split = splitSectionFile(file);
    const normalized = normalizeCodeNodeProps({ ...split, settings });
    if (split.issues.length || normalized.issues.length) throw new Error(`Invalid ${key} section: ${id}`);
    return {
      id: `${key}-${id}`, sectionId: "custom-section", version: 1, props: {},
      componentTree: [{
        id: `section-${id}`, type: "section", props: {}, style: { paddingTop: 0, paddingBottom: 0 },
        children: [{ id: `code-${id}`, type: "code", props: normalized.props, children: [] }],
      }],
    };
  };
}
