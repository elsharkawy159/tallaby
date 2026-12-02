/**
 * The fields a seller changed in UI Blocks and that aren't saved yet (ROADMAP
 * F-119g). Pure. Like a buffer of the Code Editor, an edit keeps what the store
 * held when it began (`base`): only a change to these very fields elsewhere is a
 * conflict, not a newer version of the page around them.
 */
import { stableJson } from "@workspace/lib/store-sites/blocks";
import { applyCodeValues, codeNodeOfFile, codeValuesOf, draftWithChange, type CodeValues, type SiteDraft } from "@workspace/lib/store-sites/site-files";

export type ValuesEdit = {
  values: CodeValues;
  base: CodeValues;
  /** `changed`: the same fields were changed elsewhere. `gone`: the section was deleted or is no longer code. */
  conflict: "changed" | "gone" | null;
};
/** By file id. */
export type ValuesEdits = Record<string, ValuesEdit>;

export const sameValues = (a: CodeValues, b: CodeValues): boolean => a === b || stableJson(a) === stableJson(b);

/** What the draft holds for a code file; null for any other. */
export function readValues(draft: SiteDraft, id: string): CodeValues | null {
  const node = codeNodeOfFile(draft, id);
  return node && codeValuesOf(node);
}

/** The edits after the draft was read again. The seller's own values are never touched. */
export function reconcileValues(edits: ValuesEdits, draft: SiteDraft): ValuesEdits {
  const entries = Object.entries(edits);
  if (!entries.length) return edits;
  return Object.fromEntries(
    entries.flatMap(([id, edit]): [string, ValuesEdit][] => {
      const stored = readValues(draft, id);
      if (!stored) return [[id, { ...edit, conflict: "gone" }]];
      // The other tab wrote the same thing: nothing is left to save.
      if (sameValues(stored, edit.values)) return [];
      return [[id, { ...edit, conflict: sameValues(stored, edit.base) ? null : "changed" }]];
    }),
  );
}

/** The draft as it will be once the edits are saved, for the preview and the fields. */
export function draftWithValues(draft: SiteDraft, edits: ValuesEdits, makeId: () => string): SiteDraft {
  return Object.entries(edits).reduce((current, [id, edit]) => {
    const change = applyCodeValues(current, id, edit.values);
    return change ? draftWithChange(current, change, makeId) : current;
  }, draft);
}
