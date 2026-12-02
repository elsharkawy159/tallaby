/**
 * The Code Editor's state and everything that talks to the host (ROADMAP
 * F-119f). No React and no texts: methods return an outcome and the UI says it
 * in the seller's language.
 *
 * Writes run one after the other (`queue`): files of one page share a version,
 * so two saves at once would look like a conflict with ourselves. A version
 * conflict reads the draft again; a save is then retried once when this very
 * file didn't change, and asks the seller when it did.
 */
import { createStore } from "zustand/vanilla";
import type { PageContent, SectionInstance } from "@workspace/store-sections";
import type { CodeProps } from "@workspace/lib/store-sites/blocks";
import { blockFileId, fileVersion, pageFileId, siteFiles, type SiteFile } from "@workspace/lib/store-sites/site-files";
import { starterCodeProps } from "../code/code-file.lib";
import { newId } from "../lib/editor.lib";
import type { CodeIssueView } from "../adapter.types";
import type { IdeAdapter, IdeErrorKey, IdePart, IdeResult, IdeSite } from "./ide-adapter.types";
import { bufferSaved, dirtyIds, isDirty, keepMine, openBuffer, reconcile, siteAfterSave, takeTheirs, versionsChanged, type Buffers, type IdeBuffer } from "./ide-sync.lib";
import { duplicateSection, insertSection, renameSection, replaceWithCode, restoreSection } from "./section-edits.lib";
import type { TreeRow } from "./site-tree.lib";
import { NO_TABS, closeTab, openTab, type Tabs } from "./tabs.lib";

export type IdeState = {
  site: IdeSite;
  files: SiteFile[];
  buffers: Buffers;
  tabs: Tabs;
  /** Files being saved now. */
  saving: string[];
  /** A change to the file list is running. */
  busy: boolean;
  /** Something was saved since the last publish. */
  hasChanges: boolean;
  /** Where to put the cursor; the editor takes it once (`seq` makes the same place ask again). */
  goTo: { id: string; line: number; column: number; seq: number } | null;
};

/** `conflict`: the file changed elsewhere; the UI opens the compare dialog. */
export type SaveOutcome = { ok: true } | { ok: false; reason: "issues" } | { ok: false; reason: "conflict" } | { ok: false; reason: "error"; error: IdeErrorKey };
export type ActionOutcome = { ok: true; undo?: () => Promise<ActionOutcome> } | { ok: false; error: IdeErrorKey };
export type Checked = { changed: boolean; conflicts: string[] };

const makeNodeId = () => newId("n");
const GENERIC = { success: false as const, error: "generic" as const };

/** A failed call (no network) is an error like any other. */
const safely = <T>(call: Promise<IdeResult<T>>): Promise<IdeResult<T>> => call.catch(() => GENERIC);

export function createIdeStore({ site, adapter, hasChanges = false, tabs = NO_TABS }: { site: IdeSite; adapter: IdeAdapter; hasChanges?: boolean; tabs?: Tabs }) {
  const files = siteFiles(site.draft);
  const byId = new Map(files.map((file) => [file.id, file]));
  const store = createStore<IdeState>()(() => ({
    site,
    files,
    tabs,
    buffers: Object.fromEntries(tabs.open.flatMap((id) => (byId.has(id) ? [[id, openBuffer(byId.get(id)!)]] : []))),
    saving: [],
    busy: false,
    hasChanges,
    goTo: null,
  }));
  const { getState: get, setState: set } = store;

  // One write at a time; `writes` also tells a background check that its answer is old.
  let queue: Promise<unknown> = Promise.resolve();
  let writes = 0;
  const enqueue = <T>(run: () => Promise<T>): Promise<T> => {
    writes += 1;
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };

  const patchBuffer = (id: string, change: (buffer: IdeBuffer) => IdeBuffer) =>
    set((s) => (s.buffers[id] ? { buffers: { ...s.buffers, [id]: change(s.buffers[id]!) } } : s));

  const dropBuffer = (id: string) =>
    set((s) => {
      const { [id]: _closed, ...buffers } = s.buffers;
      return { buffers, tabs: closeTab(s.tabs, id) };
    });

  const setSite = (next: IdeSite): Checked => {
    const nextFiles = siteFiles(next.draft);
    const result = reconcile(get().buffers, nextFiles);
    set((s) => ({ site: next, files: nextFiles, buffers: result.buffers, tabs: result.closed.reduce(closeTab, s.tabs) }));
    return { changed: true, conflicts: result.conflicts };
  };

  const load = async (): Promise<(Checked & { ok: true }) | { ok: false; error: IdeErrorKey }> => {
    const result = await safely(adapter.load());
    return result.success ? { ok: true, ...setSite(result.data) } : { ok: false, error: result.error };
  };

  // ---- Files ---------------------------------------------------------------

  const open = (id: string, at?: { line: number; column: number }): boolean => {
    const file = get().files.find((f) => f.id === id);
    if (!file && !get().buffers[id]) return false;
    set((s) => ({
      tabs: openTab(s.tabs, id),
      buffers: s.buffers[id] || !file ? s.buffers : { ...s.buffers, [id]: openBuffer(file) },
      ...(at && { goTo: { id, ...at, seq: (s.goTo?.seq ?? 0) + 1 } }),
    }));
    return true;
  };

  const saveNow = async (id: string): Promise<SaveOutcome> => {
    for (let attempt = 0; ; attempt++) {
      const buffer = get().buffers[id];
      if (!buffer || !isDirty(buffer)) return { ok: true };
      if (buffer.theirs) return { ok: false, reason: "conflict" };
      const { site: current } = get();
      const sent = buffer.text;
      const baseVersion = fileVersion(id, current.versions);
      const result: Awaited<ReturnType<IdeAdapter["saveFile"]>> =
        baseVersion === null ? { success: false, error: "versionConflict" } : await safely(adapter.saveFile({ fileId: id, text: sent, baseVersion }));
      if (result.success) {
        const { file, versions } = result.data;
        // Without the stored file the draft here is behind: the next check reads it again.
        const next = file ? siteAfterSave(current, file, versions, makeNodeId) : current;
        set({ site: next, files: siteFiles(next.draft), hasChanges: true });
        patchBuffer(id, (b) => bufferSaved(b, sent, file));
        return { ok: true };
      }
      if (result.issues?.length) {
        patchBuffer(id, (b) => ({ ...b, issues: result.issues! }));
        return { ok: false, reason: "issues" };
      }
      const moved = result.error === "versionConflict" || result.error === "notFound";
      if (!moved) return { ok: false, reason: "error", error: result.error };
      const loaded = await load();
      if (!loaded.ok) return { ok: false, reason: "error", error: loaded.error };
      if (get().buffers[id]?.theirs) return { ok: false, reason: "conflict" };
      if (attempt > 0) return { ok: false, reason: "error", error: result.error };
    }
  };

  const save = (id: string): Promise<SaveOutcome> =>
    enqueue(async () => {
      set((s) => ({ saving: [...s.saving, id] }));
      try {
        return await saveNow(id);
      } finally {
        set((s) => ({ saving: s.saving.filter((other) => other !== id) }));
      }
    });

  /** Saves every changed file, in tab order; stops at the first that can't be saved and shows it. */
  const saveAll = async (): Promise<SaveOutcome> => {
    const { buffers, tabs: now } = get();
    const dirty = new Set(dirtyIds(buffers));
    for (const id of now.open.filter((open) => dirty.has(open))) {
      const outcome = await save(id);
      if (!outcome.ok) {
        open(id);
        return outcome;
      }
    }
    return { ok: true };
  };

  // ---- The file list -------------------------------------------------------

  type Done = Omit<Extract<ActionOutcome, { ok: true }>, "ok"> | void;
  /**
   * One change to the list: written, then the draft is read again, so every
   * version and file name is the store's own. `drop`: the file it deletes or
   * replaces; its tab closes, unsaved changes with it (the UI asked first).
   */
  const act = <T>(write: (site: IdeSite) => Promise<IdeResult<T>>, after?: (data: T, before: IdeSite) => Done, drop?: string): Promise<ActionOutcome> =>
    enqueue(async (): Promise<ActionOutcome> => {
      set({ busy: true });
      try {
        const before = get().site;
        const result = await safely(write(before));
        if (result.success && drop) dropBuffer(drop);
        // Also after a failure: usually the store is no longer what this editor shows.
        const loaded = await load();
        if (!result.success) return { ok: false, error: result.error };
        set({ hasChanges: true });
        if (!loaded.ok) return { ok: false, error: loaded.error };
        return { ok: true, ...after?.(result.data, before) };
      } finally {
        set({ busy: false });
      }
    });

  const NOT_FOUND = { success: false as const, error: "notFound" as const };
  const pageOf = (from: IdeSite, pageId: string) => {
    const page = from.draft.pages.find((p) => p.id === pageId);
    const version = from.versions.pages[pageId];
    return page && version !== undefined ? { content: page.content, version } : null;
  };
  /** A whole-page save of `edit`'s result, on the page as it is now. */
  const savePage = (pageId: string, edit: (content: PageContent) => PageContent | null) => (from: IdeSite) => {
    const page = pageOf(from, pageId);
    const content = page && edit(page.content);
    return content ? adapter.sections.savePage({ pageId, content, version: page.version }) : Promise.resolve(NOT_FOUND);
  };
  type Place = NonNullable<TreeRow["place"]>;
  const fileOf = (place: Place) => pageFileId(place.pageId, place.sectionId);
  /** For a change that also writes into the file itself: its unsaved text is saved first, so it isn't a conflict with ourselves. */
  const pagesSavedFirst = async (part: IdePart, run: () => Promise<ActionOutcome>): Promise<ActionOutcome> =>
    // The card is written into every product list, so into other files too.
    part !== "card" || (await saveAll()).ok ? run() : { ok: false, error: "saveFileFirst" };
  const savedFirst = async (id: string, run: () => Promise<ActionOutcome>): Promise<ActionOutcome> =>
    (await save(id)).ok ? run() : { ok: false, error: "saveFileFirst" };

  const actions = {
    /** A new code section on the page, opened in a tab. `afterSectionId`: undefined = last. */
    addSection: (pageId: string, afterSectionId?: string, code: CodeProps = starterCodeProps()) =>
      act(
        (from) => {
          const page = pageOf(from, pageId);
          if (!page) return Promise.resolve(NOT_FOUND);
          return adapter.sections.add({ pageId, afterSectionId: afterSectionId ?? page.content.sections.at(-1)?.id ?? null, code, version: page.version });
        },
        ({ sectionId }) => void open(pageFileId(pageId, sectionId)),
      ),

    duplicate: (place: Place) =>
      savedFirst(fileOf(place), () => {
        let copyId = "";
        return act(
          savePage(place.pageId, (content) => {
            const copy = duplicateSection(content, place.sectionId, makeNodeId);
            copyId = copy?.sectionId ?? "";
            return copy?.content ?? null;
          }),
          () => void open(pageFileId(place.pageId, copyId)),
        );
      }),

    rename: (row: Pick<TreeRow, "id" | "place" | "blockId">, name: string) =>
      savedFirst(row.id, () =>
        row.blockId ? act(() => adapter.blocks.rename(row.blockId!, name)) : act(savePage(row.place!.pageId, (content) => renameSection(content, row.place!.sectionId, name))),
      ),

    setHidden: (place: Place, hidden: boolean) =>
      savedFirst(fileOf(place), () =>
        act((from) => {
          const page = pageOf(from, place.pageId);
          return page ? adapter.sections.setHidden({ pageId: place.pageId, sectionId: place.sectionId, hidden, version: page.version }) : Promise.resolve(NOT_FOUND);
        }),
      ),

    /** `step`: one place up (-1) or down (1). */
    move: ({ pageId, sectionId, index }: Place, step: 1 | -1) =>
      act((from) => {
        const page = pageOf(from, pageId);
        return page ? adapter.sections.move({ pageId, sectionId, toIndex: Math.max(0, index + step), version: page.version }) : Promise.resolve(NOT_FOUND);
      }),

    /** Deletes a section or a saved block; `undo` puts back what was saved. */
    remove: (row: Pick<TreeRow, "id" | "place" | "blockId">): Promise<ActionOutcome> => {
      if (row.blockId) {
        return act(
          () => adapter.blocks.remove(row.blockId!),
          (_data, before) => {
            const block = before.draft.blocks.find((b) => b.id === row.blockId);
            return block && { undo: () => act(() => adapter.blocks.save({ name: block.name, instance: block.instance }), (saved) => void open(blockFileId(saved.id))) };
          },
          row.id,
        );
      }
      const { pageId, sectionId } = row.place!;
      return act(
        (from) => {
          const page = pageOf(from, pageId);
          return page ? adapter.sections.remove({ pageId, sectionId, version: page.version }) : Promise.resolve(NOT_FOUND);
        },
        (_data, before) => {
          const sections = pageOf(before, pageId)?.content.sections ?? [];
          const index = sections.findIndex((s) => s.id === sectionId);
          const section = sections[index];
          return section && { undo: () => act(savePage(pageId, (content) => insertSection(content, section, index)), () => void open(row.id)) };
        },
        row.id,
      );
    },

    /** A Drag & Drop section becomes a code section in the same place. */
    replaceSection: (place: Place, code: CodeProps = starterCodeProps()) => {
      const id = fileOf(place);
      return act(
        savePage(place.pageId, (content) => replaceWithCode(content, place.sectionId, code, makeNodeId)),
        (_data, before) => {
          open(id);
          const section: SectionInstance | undefined = pageOf(before, place.pageId)?.content.sections.find((s) => s.id === place.sectionId);
          return section && { undo: () => act(savePage(place.pageId, (content) => restoreSection(content, section)), () => void open(id), id) };
        },
        id,
      );
    },

    replacePart: (part: IdePart, code: CodeProps) =>
      pagesSavedFirst(part, () => act((from) => adapter.parts.replace(part, code, from.versions.chromeVersion), () => void open(part), part)),

    restorePart: (part: IdePart) => pagesSavedFirst(part, () => act((from) => adapter.parts.restore(part, from.versions.chromeVersion), undefined, part)),
  };

  return {
    ...store,
    actions,
    open,
    /** Closes a tab; its unsaved changes are dropped (the UI asked first). */
    close: dropBuffer,
    setText: (id: string, text: string) => patchBuffer(id, (b) => (b.text === text ? b : { ...b, text })),
    /** What a check of `text` found; ignored once the seller typed on. */
    setIssues: (id: string, text: string, issues: CodeIssueView[]) =>
      patchBuffer(id, (b) => (b.text !== text || (issues.length === 0 && b.issues.length === 0) ? b : { ...b, issues })),
    save,
    saveAll,
    /** The seller's answer to the compare dialog. "mine" saves over the newer text. */
    resolve: (id: string, answer: "mine" | "theirs"): Promise<SaveOutcome> => {
      const buffer = get().buffers[id];
      if (!buffer?.theirs) return Promise.resolve({ ok: true });
      if (answer === "mine") {
        patchBuffer(id, keepMine);
        return save(id);
      }
      const theirs = takeTheirs(buffer);
      if (theirs) patchBuffer(id, () => theirs);
      else dropBuffer(id);
      return Promise.resolve({ ok: true });
    },
    /**
     * Whether the draft changed elsewhere, and if so the newest of it: clean
     * files show it, files with unsaved changes are reported in `conflicts`.
     * Does nothing while a write runs, or when one started meanwhile.
     */
    check: async (): Promise<Checked> => {
      const none: Checked = { changed: false, conflicts: [] };
      const seen = writes;
      const { saving, busy } = get();
      if (saving.length || busy) return none;
      const remote = await adapter.versions().catch(() => null);
      if (!remote?.success || seen !== writes || !versionsChanged(get().site.versions, remote.data)) return none;
      const loaded = await enqueue(load);
      if (!loaded.ok) return none;
      set({ hasChanges: true });
      return { changed: true, conflicts: loaded.conflicts };
    },
    published: () => set({ hasChanges: false }),
    hasUnsaved: () => dirtyIds(get().buffers).length > 0,
  };
}

export type IdeStore = ReturnType<typeof createIdeStore>;
