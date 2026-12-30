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
import { MAX_SECTIONS_PER_PAGE, type PageContent, type SectionInstance } from "@workspace/store-sections";
import type { CodeProps } from "@workspace/lib/store-sites/blocks";
import { applyCodeValues, blockFileId, fileTooLarge, fileVersion, pageFileId, sectionFileId, snippetFileId, withSharedFiles, type CodeValues, type SiteFileChange, type SiteVersionsPatch, type SiteFile } from "@workspace/lib/store-sites/site-files";
import { starterCodeProps } from "../code/code-file.lib";
import { newId } from "../lib/editor.lib";
import type { CodeIssueView } from "../adapter.types";
import type { IdeAdapter, IdeErrorKey, IdePart, IdeResult, IdeSite, ThemeFileType } from "./ide-adapter.types";
import { applyTemplate, freeFileName, ideFiles, templatePageId } from "./ide-paths.lib";
import { bufferSaved, dirtyIds, isDirty, keepMine, openBuffer, reconcile, siteAfterChange, siteAfterSave, takeTheirs, versionsChanged, type Buffers, type IdeBuffer } from "./ide-sync.lib";
import { convertToCode, duplicateSection, insertSection, putSections, renameSection, replaceWithCode, restoreSection, takeOutSections } from "./section-edits.lib";
import type { TreeRow } from "./site-tree.lib";
import { NO_TABS, closeTab, openTab, type Tabs } from "./tabs.lib";
import { readValues, reconcileValues, sameValues, type ValuesEdits } from "./values.lib";

export type IdeState = {
  site: IdeSite;
  files: SiteFile[];
  buffers: Buffers;
  /** UI Blocks: fields changed and not saved yet, by file. */
  values: ValuesEdits;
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

/** The host sends the theme's shared code once; every section that draws it holds it here. */
const filled = (site: IdeSite): IdeSite => ({ ...site, draft: withSharedFiles(site.draft) });

export function createIdeStore({ site: given, adapter, hasChanges = false, tabs = NO_TABS }: { site: IdeSite; adapter: IdeAdapter; hasChanges?: boolean; tabs?: Tabs }) {
  const site = filled(given);
  const files = ideFiles(site.draft);
  const byId = new Map(files.map((file) => [file.id, file]));
  const store = createStore<IdeState>()(() => ({
    site,
    files,
    tabs,
    buffers: Object.fromEntries(tabs.open.flatMap((id) => (byId.has(id) ? [[id, openBuffer(byId.get(id)!)]] : []))),
    values: {},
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

  /** What every finished write sets. The count tells `publishStarted` about the ones the publish may have missed. */
  let changes = 0;
  const changed = () => {
    changes += 1;
    return { hasChanges: true };
  };

  const patchBuffer = (id: string, change: (buffer: IdeBuffer) => IdeBuffer) =>
    set((s) => (s.buffers[id] ? { buffers: { ...s.buffers, [id]: change(s.buffers[id]!) } } : s));

  const dropBuffer = (id: string) =>
    set((s) => {
      const { [id]: _closed, ...buffers } = s.buffers;
      return { buffers, tabs: closeTab(s.tabs, id) };
    });

  const setSite = (read: IdeSite): Checked => {
    const next = filled(read);
    const nextFiles = ideFiles(next.draft);
    const result = reconcile(get().buffers, nextFiles);
    set((s) => ({ site: next, files: nextFiles, buffers: result.buffers, tabs: result.closed.reduce(closeTab, s.tabs), values: reconcileValues(s.values, next.draft) }));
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

  type Saved = { file: SiteFile | null; versions: SiteVersionsPatch; change?: SiteFileChange };
  /** A page's list has no file of its own in the store: it is saved as the page, in its new order. */
  const saveTemplate = async (from: IdeSite, pageId: string, text: string): Promise<IdeResult<Saved> & { issues?: CodeIssueView[] }> => {
    const applied = applyTemplate(from.draft, pageId, text);
    const version = from.versions.pages[pageId];
    if (!applied || version === undefined) return { success: false, error: "notFound" };
    if ("issues" in applied) return { ...GENERIC, issues: applied.issues };
    const { content } = applied;
    const result = await safely(adapter.sections.savePage({ pageId, content, version }));
    if (!result.success) return result;
    return { success: true, data: { file: null, versions: { pages: { [pageId]: result.data.draftVersion } }, change: { type: "page", pageId, sectionIndex: 0, content } } };
  };

  const saveNow = async (id: string): Promise<SaveOutcome> => {
    for (let attempt = 0; ; attempt++) {
      const buffer = get().buffers[id];
      if (!buffer || !isDirty(buffer)) return { ok: true };
      if (buffer.theirs) return { ok: false, reason: "conflict" };
      const { site: current } = get();
      const sent = buffer.text;
      // The host refuses such a text unread, without saying why.
      const tooLarge = fileTooLarge(sent);
      if (tooLarge) {
        patchBuffer(id, (b) => ({ ...b, issues: [tooLarge] }));
        return { ok: false, reason: "issues" };
      }
      const pageId = templatePageId(id);
      const baseVersion = fileVersion(id, current.versions);
      const result: IdeResult<Saved> & { issues?: CodeIssueView[] } = pageId
        ? await saveTemplate(current, pageId, sent)
        : baseVersion === null
          ? { success: false, error: "versionConflict" }
          : await safely(adapter.saveFile({ fileId: id, text: sent, baseVersion }));
      if (result.success) {
        const { file, versions, change } = result.data;
        // Without the stored file the draft here is behind: the next check reads it again.
        const next = change ? siteAfterChange(current, change, versions, makeNodeId) : file ? siteAfterSave(current, file, versions, makeNodeId) : current;
        const nextFiles = ideFiles(next.draft);
        const stored = file || change ? (nextFiles.find((f) => f.id === id) ?? null) : null;
        set({ site: next, files: nextFiles, ...changed() });
        patchBuffer(id, (b) => bufferSaved(b, sent, file && stored ? { ...file, path: stored.path } : stored));
        // A new name in a section's code is a new name in its page's list.
        set((s) => {
          const lists = Object.fromEntries(Object.entries(s.buffers).filter(([other]) => other !== id && templatePageId(other)));
          return { buffers: { ...s.buffers, ...reconcile(lists, nextFiles).buffers } };
        });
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

  // ---- The fields of code files (UI Blocks) ----------------------------------

  const saveValuesNow = async (id: string): Promise<SaveOutcome> => {
    for (let retried = false; ; ) {
      const edit = get().values[id];
      if (!edit) return { ok: true };
      if (edit.conflict) return { ok: false, reason: "conflict" };
      const { site: current } = get();
      const sent = edit.values;
      const baseVersion = fileVersion(id, current.versions);
      const result: Awaited<ReturnType<IdeAdapter["saveValues"]>> =
        baseVersion === null ? { success: false, error: "versionConflict" } : await safely(adapter.saveValues({ fileId: id, values: sent, baseVersion }));
      if (result.success) {
        const { versions, values } = result.data;
        const next = siteAfterChange(current, applyCodeValues(current.draft, id, values ?? sent), versions, makeNodeId);
        set((s) => {
          const { [id]: now, ...others } = s.values;
          // Changed again meanwhile: saved next, over what is stored now.
          const left = now && now.values !== sent ? { ...others, [id]: { ...now, base: values ?? sent } } : others;
          return { site: next, files: ideFiles(next.draft), values: left };
        });
        set(changed());
        retried = false;
        continue;
      }
      const moved = result.error === "versionConflict" || result.error === "notFound" || result.error === "notCode";
      if (!moved) return { ok: false, reason: "error", error: result.error };
      const loaded = await load();
      if (!loaded.ok) return { ok: false, reason: "error", error: loaded.error };
      if (get().values[id]?.conflict) return { ok: false, reason: "conflict" };
      if (retried) return { ok: false, reason: "error", error: result.error };
      retried = true;
    }
  };
  const saveValues = (id: string): Promise<SaveOutcome> =>
    enqueue(async () => {
      set((s) => ({ saving: [...s.saving, id] }));
      try {
        return await saveValuesNow(id);
      } finally {
        set((s) => ({ saving: s.saving.filter((other) => other !== id) }));
      }
    });
  const saveAllValues = async (): Promise<SaveOutcome> => {
    for (const id of Object.keys(get().values)) {
      const outcome = await saveValues(id);
      if (!outcome.ok) return outcome;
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
        set(changed());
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

  type SharedFile = NonNullable<TreeRow["shared"]>;
  const sharedId = (type: ThemeFileType, name: string) => (type === "section" ? sectionFileId(name) : snippetFileId(name));

  const actions = {
    /** A checked theme ZIP into the draft (F-148h). The UI saves open files first; an import replaces them. */
    importTheme: (zip: Uint8Array) =>
      act(
        async () => {
          const result = await adapter.theme!.import({ zip, apply: true });
          // The check passed a moment ago; the store changed since.
          return result.success && !result.data.applied ? { success: false as const, error: "versionConflict" as const } : result;
        },
        () => ({ undo: () => act(() => adapter.theme!.undo()) }),
      ),

    /** A new shared section or snippet of the theme, opened in a tab. */
    addThemeFile: (type: ThemeFileType, name: string, text: string): Promise<ActionOutcome> =>
      act((from) => adapter.changeThemeFile({ type, add: { name, text }, version: from.versions.designVersion }), () => void open(sharedId(type, name))),

    duplicateThemeFile: ({ type, name }: SharedFile): Promise<ActionOutcome> => {
      const id = sharedId(type, name);
      return savedFirst(id, () => {
        const { site: now, files } = get();
        const text = files.find((f) => f.id === id)?.text;
        const copy = freeFileName(name, (type === "section" ? now.draft.theme?.sections : now.draft.theme?.snippets) ?? {});
        return text === undefined ? Promise.resolve({ ok: false as const, error: "notFound" as const }) : actions.addThemeFile(type, copy, text);
      });
    },

    renameThemeFile: ({ type, name }: SharedFile, to: string): Promise<ActionOutcome> => {
      const id = sharedId(type, name);
      return savedFirst(id, () => {
        const text = get().files.find((f) => f.id === id)?.text;
        if (text === undefined) return Promise.resolve({ ok: false as const, error: "notFound" as const });
        return act((from) => adapter.changeThemeFile({ type, add: { name: to, text }, remove: name, version: from.versions.designVersion }), () => void open(sharedId(type, to)), id);
      });
    },

    removeThemeFile: ({ type, name }: SharedFile): Promise<ActionOutcome> => {
      const id = sharedId(type, name);
      const text = get().files.find((f) => f.id === id)?.text ?? "";
      return act((from) => adapter.changeThemeFile({ type, remove: name, version: from.versions.designVersion }), () => ({ undo: () => actions.addThemeFile(type, name, text) }), id);
    },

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
    move: (place: Place, step: 1 | -1): Promise<ActionOutcome> => actions.moveTo(place, place.index + step),

    /** To `toIndex`, as the list shows it afterwards. */
    moveTo: ({ pageId, sectionId }: Pick<Place, "pageId" | "sectionId">, toIndex: number): Promise<ActionOutcome> =>
      act((from) => {
        const page = pageOf(from, pageId);
        return page ? adapter.sections.move({ pageId, sectionId, toIndex: Math.max(0, toIndex), version: page.version }) : Promise.resolve(NOT_FOUND);
      }),

    /**
     * Puts `sections` on the page at `index` (null = last), or in the place of
     * section `replaces`: one save, and one undo that takes them all out again.
     */
    putSections: (pageId: string, sections: readonly SectionInstance[], at: { index: number | null } | { replaces: string }): Promise<ActionOutcome> =>
      act(
        (from): Promise<IdeResult<{ draftVersion: number }>> => {
          const page = pageOf(from, pageId);
          const content = page && putSections(page.content, sections, at);
          if (!content) return Promise.resolve(NOT_FOUND);
          if (content.sections.length > MAX_SECTIONS_PER_PAGE) return Promise.resolve({ success: false, error: "tooManySections" });
          return adapter.sections.savePage({ pageId, content, version: page.version });
        },
        (_data, before) => {
          const old = pageOf(before, pageId)?.content.sections ?? [];
          const index = "replaces" in at ? old.findIndex((s) => s.id === at.replaces) : -1;
          const section = old[index];
          const ids = sections.map((s) => s.id);
          return { undo: () => act(savePage(pageId, (content) => takeOutSections(content, ids, section ? { section, index } : null))) };
        },
      ),

    /** Keeps a copy of a page's section in My Blocks. */
    saveBlock: (place: Place, name: string): Promise<ActionOutcome> =>
      act((from): Promise<IdeResult<unknown>> => {
        const section = pageOf(from, place.pageId)?.content.sections.find((s) => s.id === place.sectionId);
        return section ? adapter.blocks.save({ name, instance: section }) : Promise.resolve(NOT_FOUND);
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

    /** A Drag & Drop section becomes a code section in the same place. `converted`: the code is this section itself, so it keeps its settings. */
    replaceSection: (place: Place, code: CodeProps = starterCodeProps(), { converted = false }: { converted?: boolean } = {}) => {
      const id = fileOf(place);
      return act(
        savePage(place.pageId, (content) => (converted ? convertToCode : replaceWithCode)(content, place.sectionId, code, makeNodeId)),
        (_data, before) => {
          open(id);
          const section: SectionInstance | undefined = pageOf(before, place.pageId)?.content.sections.find((s) => s.id === place.sectionId);
          return section && { undo: () => act(savePage(place.pageId, (content) => restoreSection(content, section)), () => void open(id), id) };
        },
        id,
      );
    },

    /** `converted`: the code is the header's or footer's own design. */
    replacePart: (part: IdePart, code: CodeProps, { converted = false }: { converted?: boolean } = {}) =>
      pagesSavedFirst(part, () => act((from) => adapter.parts.replace(part, code, fileVersion(part, from.versions), converted), () => void open(part), part)),

    restorePart: (part: IdePart) => pagesSavedFirst(part, () => act((from) => adapter.parts.restore(part, fileVersion(part, from.versions)), undefined, part)),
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
      set(changed());
      return { changed: true, conflicts: loaded.conflicts };
    },
    /**
     * Called as a publish starts; call the result once it succeeded. A write
     * that finished in between may have missed the published version, so it
     * still counts as a change. One that finishes later says so itself.
     */
    publishStarted: () => {
      const seen = changes;
      return () => {
        if (seen === changes) set({ hasChanges: false });
      };
    },
    hasUnsaved: () => dirtyIds(get().buffers).length > 0 || Object.keys(get().values).length > 0,

    /** The seller changed a field of a code file; `saveValues` saves it. */
    editValues: (id: string, change: (values: CodeValues) => CodeValues) =>
      set((s) => {
        const edit = s.values[id];
        const now = edit?.values ?? readValues(s.site.draft, id);
        if (!now) return s;
        const next = change(now);
        if (sameValues(next, now)) return s;
        return { values: { ...s.values, [id]: { values: next, base: edit?.base ?? now, conflict: edit?.conflict ?? null } } };
      }),
    saveValues,
    saveAllValues,
    /** Once everything asked for so far is written (or refused). */
    settled: () => queue,
    /** The seller's answer when fields they changed were changed elsewhere too. "mine" saves over the newer ones. */
    resolveValues: (id: string, answer: "mine" | "theirs"): Promise<SaveOutcome> => {
      const edit = get().values[id];
      if (!edit?.conflict) return Promise.resolve({ ok: true });
      const theirs = readValues(get().site.draft, id);
      if (answer === "mine" && theirs) {
        set((s) => ({ values: { ...s.values, [id]: { ...edit, base: theirs, conflict: null } } }));
        return saveValues(id);
      }
      set((s) => {
        const { [id]: _dropped, ...values } = s.values;
        return { values };
      });
      return Promise.resolve({ ok: true });
    },
  };
}

export type IdeStore = ReturnType<typeof createIdeStore>;
