import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorAdapter } from "../adapter.types";
import type { EditorResult } from "../editor.dto";
import { createDraftSaver } from "./draft-save.lib";
import { createEditorStore, hasPendingChanges } from "./editor.store";

const HOME = "home";
const page = (id: string) => ({ id, slug: id, isHome: id === HOME, name: { ar: id }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 });

/** An editor on a server that keeps one version per page and refuses an older one (`saveStorePageDraft`). */
function setup() {
  const store = createEditorStore({
    pages: [page(HOME), page("about")],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
  });
  const server: Record<string, number> = { [HOME]: 1, about: 1 };
  const answer = (id: string, version: number): EditorResult<{ draftVersion: number }> =>
    version === server[id] ? { success: true, data: { draftVersion: ++server[id]! } } : { success: false, error: "versionConflict" };
  const saveDraft = vi.fn<EditorAdapter["saveDraft"]>(async (id, _content, version) => answer(id, version));
  const adapter = { saveDraft, saveChrome: vi.fn(), saveDesignSystem: vi.fn() } as unknown as EditorAdapter;
  const save = createDraftSaver(store);
  const type = (id = HOME) => store.getState().editPage(id, () => ({ sections: [] }));
  return { store, adapter, saveDraft, answer, server, type, flush: () => save(adapter), status: () => store.getState().saveStatus };
}

describe("saving the editor's drafts", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("saves what changed and says so", async () => {
    const { store, saveDraft, type, flush, status } = setup();
    expect(await flush()).toBe(true);
    expect(saveDraft).not.toHaveBeenCalled();
    type();
    expect(await flush()).toBe(true);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(status()).toBe("saved");
    expect(store.getState().pages[0]!.version).toBe(2);
  });

  it("a save that never came back can be tried again, with everything typed since", async () => {
    const { store, saveDraft, server, type, flush, status } = setup();
    type();
    saveDraft.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await flush()).toBe(false);
    // The top bar offers "Try again" only for this status.
    expect(status()).toBe("error");
    type();
    expect(await flush()).toBe(true);
    expect(status()).toBe("saved");
    expect(server[HOME]).toBe(2);
    expect(hasPendingChanges(store.getState())).toBe(false);
  });

  it("several savers waiting for a slow save go one after another, so none takes our own save for someone else's", async () => {
    const { saveDraft, answer, server, type, flush, status } = setup();
    let finish!: () => void;
    saveDraft.mockImplementationOnce((id, _content, version) => new Promise((resolve) => (finish = () => resolve(answer(id, version)))));
    type();
    const slow = flush();
    type();
    const autosave = flush();
    const publish = flush();
    finish();
    await slow;
    expect(await Promise.all([autosave, publish])).toEqual([true, true]);
    expect(status()).toBe("saved");
    expect(server[HOME]).toBe(3);
  });

  it("stops at a real change made elsewhere", async () => {
    const { server, saveDraft, type, flush, status } = setup();
    server[HOME] = 5;
    type();
    expect(await flush()).toBe(false);
    expect(status()).toBe("conflict");
    expect(await flush()).toBe(false);
    expect(saveDraft).toHaveBeenCalledTimes(1);
  });

  it("a page deleted while it was being edited never blocks saving", async () => {
    const { store, type, flush, status } = setup();
    type("about");
    store.getState().setPages(store.getState().pages.filter((p) => p.id !== "about"));
    expect(await flush()).toBe(true);
    expect(status()).toBe("saved");
  });
});
