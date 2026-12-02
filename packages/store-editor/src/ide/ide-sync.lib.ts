/**
 * The Code Editor's open files against the store's draft (ROADMAP F-119f).
 * Pure. A buffer holds three texts of its file:
 *
 * - `text`: what is in the editor now.
 * - `saved`: the text the seller last saved or opened. Dirty = they differ.
 * - `base`: the store's own text at that moment (a save tidies the file, so it
 *   can differ from `saved`). When the store's text is no longer `base`,
 *   someone else changed this very file.
 *
 * Versions belong to a page, not to a file, so a newer version alone is no
 * conflict: another section of the page may have changed. Only `base` says so.
 */
import { applyFile, mergeVersions, type SiteFile, type SiteVersions, type SiteVersionsPatch } from "@workspace/lib/store-sites/site-files";
import { replaceCards } from "@workspace/lib/store-sites/blocks";
import type { CodeIssueView, DraftVersions } from "../adapter.types";
import type { IdeSite } from "./ide-adapter.types";

/** What the store holds now for a file that changed elsewhere while it had unsaved changes. */
export type Theirs = { state: "changed"; file: SiteFile } | { state: "gone" };

export type IdeBuffer = {
  id: string;
  path: string;
  kind: SiteFile["kind"];
  text: string;
  saved: string;
  /** Null: unknown (someone saved at the same moment), so the next load counts as a change. */
  base: string | null;
  issues: CodeIssueView[];
  theirs: Theirs | null;
};
export type Buffers = Record<string, IdeBuffer>;

export const openBuffer = (file: SiteFile): IdeBuffer => ({
  id: file.id,
  path: file.path,
  kind: file.kind,
  text: file.text,
  saved: file.text,
  base: file.text,
  issues: [],
  theirs: null,
});

export const isDirty = (buffer: IdeBuffer | undefined): boolean => buffer !== undefined && buffer.text !== buffer.saved;
export const dirtyIds = (buffers: Buffers): string[] => Object.values(buffers).filter(isDirty).map((b) => b.id);

export type Reconciled = {
  buffers: Buffers;
  /** Clean files that show a newer text now. */
  reloaded: string[];
  /** Files with unsaved changes that changed elsewhere too, since the last time. */
  conflicts: string[];
  /** Clean files that are gone; their tabs close. */
  closed: string[];
};

/** The open files after the draft was read again. Unsaved changes are never touched. */
export function reconcile(buffers: Buffers, files: readonly SiteFile[]): Reconciled {
  const byId = new Map(files.map((file) => [file.id, file]));
  const out: Reconciled = { buffers: {}, reloaded: [], conflicts: [], closed: [] };
  for (const buffer of Object.values(buffers)) {
    const file = byId.get(buffer.id);
    if (file && file.kind === buffer.kind && file.text === buffer.base) {
      // Not this file: only its name or place may have changed.
      out.buffers[buffer.id] = buffer.path === file.path && !buffer.theirs ? buffer : { ...buffer, path: file.path, theirs: null };
      continue;
    }
    if (!isDirty(buffer) || buffer.text === file?.text) {
      if (file) {
        out.buffers[buffer.id] = openBuffer(file);
        out.reloaded.push(buffer.id);
      } else out.closed.push(buffer.id);
      continue;
    }
    const theirs: Theirs = file ? { state: "changed", file } : { state: "gone" };
    if (!buffer.theirs) out.conflicts.push(buffer.id);
    out.buffers[buffer.id] = { ...buffer, theirs };
  }
  return out;
}

/** A file after its save: `sent` is what was saved (the seller may have typed more since), `file` what is stored. */
export function bufferSaved(buffer: IdeBuffer, sent: string, file: SiteFile | null): IdeBuffer {
  return { ...buffer, saved: sent, base: file?.text ?? null, path: file?.path ?? buffer.path, issues: buffer.text === sent ? [] : buffer.issues, theirs: null };
}

/** Whether "keep mine" is possible: the file is still there and the same kind (a section replaced with code is another). */
export const canKeepMine = (buffer: IdeBuffer): boolean => buffer.theirs?.state === "changed" && buffer.theirs.file.kind === buffer.kind;

/** The seller chose their own text: the next save goes over the newer one. */
export function keepMine(buffer: IdeBuffer): IdeBuffer {
  return buffer.theirs?.state === "changed" ? { ...buffer, base: buffer.theirs.file.text, path: buffer.theirs.file.path, theirs: null } : buffer;
}

/** The seller chose the newer text; null when the file is gone, so its tab closes. */
export const takeTheirs = (buffer: IdeBuffer): IdeBuffer | null => (buffer.theirs?.state === "changed" ? openBuffer(buffer.theirs.file) : null);

/** Whether the draft changed since it was read. This editor never holds a version of its own, so any difference counts. */
export function versionsChanged(local: SiteVersions, remote: DraftVersions): boolean {
  if (local.chromeVersion !== remote.chromeVersion || local.designVersion !== remote.designVersion) return true;
  const ids = new Set([...Object.keys(local.pages), ...Object.keys(remote.pages)]);
  return [...ids].some((id) => local.pages[id] !== remote.pages[id]);
}

/** The draft with a saved file in it, so the preview and the file list follow without reading everything again. */
export function siteAfterSave(site: IdeSite, file: SiteFile, patch: SiteVersionsPatch, makeId: () => string): IdeSite {
  const versions = mergeVersions(site.versions, patch);
  const applied = applyFile(site.draft, file.id, file.text);
  if (!applied.success) return { ...site, versions };
  const { draft } = site;
  const { change } = applied;
  switch (change.type) {
    case "theme":
      return { versions, draft: { ...draft, designSystem: change.designSystem } };
    case "chrome":
      return { versions, draft: { ...draft, [change.part]: change.instance } };
    case "page":
      return { versions, draft: { ...draft, pages: draft.pages.map((p) => (p.id === change.pageId ? { ...p, content: change.content } : p)) } };
    case "card":
      // The card has a copy in every product list of every page.
      return { versions, draft: { ...draft, pages: draft.pages.map((p) => ({ ...p, content: replaceCards(p.content, change.code, makeId).content })) } };
    case "block":
      return {
        versions,
        draft: { ...draft, blocks: draft.blocks.map((b) => (b.id === change.blockId ? { ...b, instance: change.instance, updatedAt: versions.blocks[b.id] ?? b.updatedAt } : b)) },
      };
  }
}
