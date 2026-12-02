/**
 * Changes to a page's section list that the Code Editor builds itself and
 * saves as a whole page, the way Drag & Drop does (ROADMAP F-119f). Pure; each
 * returns null when the section isn't there any more.
 */
import type { PageContent, SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { codeSection, instanceFromBlock, withCodeProps, type CodeProps, type MakeId } from "@workspace/lib/store-sites/blocks";
import { renameNode } from "../lib/editor-selection.lib";

const indexOf = (content: PageContent, sectionId: string) => content.sections.findIndex((s) => s.id === sectionId);
const replaceAt = (content: PageContent, index: number, section: SectionInstance): PageContent => ({
  ...content,
  sections: content.sections.map((s, i) => (i === index ? section : s)),
});

/** The section at `index` (past the end = last): undo of a delete. */
export function insertSection(content: PageContent, section: SectionInstance, index: number): PageContent | null {
  if (indexOf(content, section.id) >= 0) return null;
  return { ...content, sections: [...content.sections.slice(0, index), section, ...content.sections.slice(index)] };
}

/** The sections in one go: at `index` (null = last), or in the place of section `replaces`. */
export function putSections(content: PageContent, sections: readonly SectionInstance[], at: { index: number | null } | { replaces: string }): PageContent | null {
  const old = content.sections;
  const replaces = "replaces" in at;
  const index = replaces ? indexOf(content, at.replaces) : Math.min(at.index ?? old.length, old.length);
  if (index < 0 || !sections.length) return null;
  return { ...content, sections: [...old.slice(0, index), ...sections, ...old.slice(replaces ? index + 1 : index)] };
}

/** Undo of `putSections`: what is still there of it goes, and the section it replaced comes back in that place. */
export function takeOutSections(content: PageContent, ids: readonly string[], replaced: { section: SectionInstance; index: number } | null): PageContent | null {
  const first = content.sections.findIndex((s) => ids.includes(s.id));
  const left = { ...content, sections: content.sections.filter((s) => !ids.includes(s.id)) };
  return replaced ? insertSection(left, replaced.section, first < 0 ? replaced.index : first) : left;
}

/** A copy right after the section, with new ids everywhere. */
export function duplicateSection(content: PageContent, sectionId: string, makeId: MakeId): { content: PageContent; sectionId: string } | null {
  const index = indexOf(content, sectionId);
  if (index < 0) return null;
  const copy = instanceFromBlock({ instance: content.sections[index]! }, makeId);
  return { content: insertSection(content, copy, index + 1)!, sectionId: copy.id };
}

/** The section as it was (undo of "Replace with code"). */
export function restoreSection(content: PageContent, section: SectionInstance): PageContent | null {
  const index = indexOf(content, section.id);
  return index < 0 ? null : replaceAt(content, index, section);
}

/** New code in the section's place. It keeps its id, so its tab stays open. */
export function replaceWithCode(content: PageContent, sectionId: string, code: CodeProps, makeId: MakeId): PageContent | null {
  const index = indexOf(content, sectionId);
  return index < 0 ? null : replaceAt(content, index, { ...codeSection(code, makeId), id: sectionId });
}

/**
 * The section as code that looks the same (`treeToCode`), in its place. It keeps
 * its id and its own settings: colours, width, padding, animation, hidden.
 */
export function convertToCode(content: PageContent, sectionId: string, code: CodeProps, makeId: MakeId): PageContent | null {
  const index = indexOf(content, sectionId);
  if (index < 0) return null;
  const { source: _source, libraryRef: _libraryRef, savedBlockRef: _savedBlockRef, slots: _slots, ...section } = content.sections[index]!;
  return replaceAt(content, index, { ...section, componentTree: codeSection(code, makeId).componentTree });
}

/** A new name, where Layers keeps it: the code element's, else the section's first element's. */
export function renameSection(content: PageContent, sectionId: string, name: string): PageContent | null {
  const index = indexOf(content, sectionId);
  const section = content.sections[index];
  if (!section) return null;
  const code = codeSectionNode(section.componentTree);
  if (code) return replaceAt(content, index, withCodeProps(section, renameNode(code, name).props)!);
  const [root, ...rest] = section.componentTree ?? [];
  return root ? replaceAt(content, index, { ...section, componentTree: [renameNode(root, name), ...rest] }) : null;
}
