import type { EditorAdapter } from "../adapter.types";
import { saveDirtyChrome } from "./chrome-save.lib";
import { hasPendingChanges, type EditorStore } from "./editor.store";

type SaveAdapter = Pick<EditorAdapter, "saveDraft" | "saveChrome" | "saveDesignSystem">;

/** Saves every dirty page, the header/footer and the theme. False when a save was refused; `saveStatus` says why. */
async function saveDrafts(store: EditorStore, adapter: SaveAdapter): Promise<boolean> {
  const state = store.getState();
  if (state.saveStatus === "conflict") return false;
  if (!hasPendingChanges(state)) {
    if (state.saveStatus !== "saved") state.setSaveStatus("saved");
    return true;
  }
  state.setSaveStatus("saving");

  for (const pageId of Object.keys(state.dirtyPages)) {
    const page = store.getState().pages.find((p) => p.id === pageId);
    if (!page) continue;
    const content = page.content;
    const result = await adapter.saveDraft(pageId, content, page.version);
    if (!result.success) {
      store.getState().setSaveStatus(result.error === "versionConflict" ? "conflict" : "error");
      return false;
    }
    store.getState().markPageSaved(pageId, result.data.draftVersion, content);
  }

  const chrome = await saveDirtyChrome(store, adapter);
  if (chrome !== "ok") {
    store.getState().setSaveStatus(chrome);
    return false;
  }

  if (store.getState().dirtyDesign) {
    const { designSystem, designVersion } = store.getState();
    const result = await adapter.saveDesignSystem(designSystem, designVersion);
    if (!result.success) {
      store.getState().setSaveStatus(result.error === "versionConflict" ? "conflict" : "error");
      return false;
    }
    store.getState().markDesignSaved(result.data.version, designSystem);
  }

  const done = !hasPendingChanges(store.getState());
  store.getState().setSaveStatus(done ? "saved" : "unsaved");
  return true;
}

/**
 * One editor's save: true when nothing is left to save. One runs at a time,
 * however many callers wait (autosave, Publish, Preview): two at once would
 * send the same version, and the second would look like a change made elsewhere.
 * A save that throws counts as failed, so the seller can try again.
 */
export function createDraftSaver(store: EditorStore) {
  let running: Promise<boolean> | null = null;
  return async (adapter: SaveAdapter): Promise<boolean> => {
    while (running) await running;
    running = saveDrafts(store, adapter).catch((error: unknown) => {
      console.error("[store-editor] save failed", error);
      store.getState().setSaveStatus("error");
      return false;
    });
    const ok = await running;
    running = null;
    return ok && !hasPendingChanges(store.getState());
  };
}
