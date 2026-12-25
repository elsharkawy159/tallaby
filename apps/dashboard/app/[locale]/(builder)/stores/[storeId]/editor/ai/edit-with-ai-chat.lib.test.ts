import { describe, expect, it, vi } from "vitest";
import { AI_CHAT_MAX_MESSAGES, activeAiSuggestions, type AiStreamHandlers } from "@workspace/store-editor/ai-chat";
import type { EditWithAiInput, EditWithAiProposal, EditWithAiTurnView } from "./server/edit-with-ai.dto";
import {
  afterStoreChange,
  accountChatKey,
  canRetryError,
  CHAT_KEEP_MS,
  chatStorageKey,
  classifyFile,
  cleanLinks,
  createChatStorage,
  createEditWithAiChat,
  pastedFiles,
  migrateStoredChat,
  normalizeView,
  sentAttachmentsOf,
  type AppliedSiteTurn,
  type ChatActions,
  type ChatDeps,
  type EditWithAiMessage,
  type EditWithAiStream,
  type SiteTurnChanges,
  type TurnContext,
} from "./edit-with-ai-chat.lib";

const view = (patch: Partial<EditWithAiTurnView> = {}): EditWithAiTurnView => ({
  reply: "Done",
  route: "site",
  siteChanges: null,
  proposals: [],
  cards: [],
  suggestions: [],
  links: [],
  rejected: [],
  creditsUsed: 0,
  creditsRemaining: null,
  ...patch,
});

const PAGE = "22222222-2222-4222-8222-222222222222";
const changes = (patch: Partial<SiteTurnChanges> = {}): SiteTurnChanges => ({
  pageId: PAGE,
  target: { kind: "page", sectionId: "s-hero" },
  ops: [{ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", text: { ar: "شتاء", en: "Winter" } }] as unknown as SiteTurnChanges["ops"],
  applied: ["Changed the hero"],
  previews: {},
  contentLocale: "en",
  changed: { kind: "page", sectionId: "s-hero" },
  ...patch,
});

const ACTION = "act_aaaaaaaaaaaaaaaaaaaaaa";
const proposal = (actionId = ACTION): EditWithAiProposal => ({
  actionId,
  tool: "create_product",
  skill: "products",
  card: { title: "agent.card.products.create.title", params: { name: "Mug" }, lines: [{ key: "agent.card.products.staysDraft" }], risk: "low" },
  credits: 1,
  expiresAt: "2026-11-26T12:00:00Z",
});

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k), data };
}

/** Resolves the next `n` microtask turns (uploads and turns are a few awaits deep). */
const flush = async (n = 20) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

/** A stream that answers each turn with the next of `answers` (a view, or an error key). */
const answering = (...answers: (EditWithAiTurnView | string)[]): EditWithAiStream =>
  vi.fn(async (_body: EditWithAiInput, handlers: AiStreamHandlers<EditWithAiTurnView>) => {
    const next = answers.length > 1 ? answers.shift()! : (answers[0] ?? view());
    if (typeof next === "string") handlers.onError(next);
    else handlers.onResult(next);
  });

function setup(deps: Partial<ChatDeps> = {}) {
  let id = 0;
  const actions: ChatActions = {
    uploads: vi.fn(async (input: Parameters<ChatActions["uploads"]>[0]) => ({
      success: true as const,
      data: input.files.map((f, i: number) => ({ kind: f.kind, path: `seller/store/${f.name}-${i}`, bucket: "store-media", token: "tok", ...(f.kind === "image" && { url: `https://cdn/${f.name}` }) })),
    })),
    confirm: vi.fn(async () => ({ success: true as const, data: { tool: "create_product", result: { productId: "p1", status: "draft", slug: "mug" }, creditsUsed: 1, creditsRemaining: 39 } })),
    cancel: vi.fn(async () => ({ success: true as const, data: null })),
  };
  const uploadFile = vi.fn(async () => {});
  const storage = memoryStorage();
  const onStoreChanged = vi.fn();
  const onCredits = vi.fn();
  const flushEditor = vi.fn(async () => true);
  let context: TurnContext = { pageId: PAGE, contentLocale: "en" };
  /** The editor's undo step of each applied turn, and whether it is still the newest. */
  const marker = { step: "undo" };
  let newest: object | null = marker;
  const undo = vi.fn();
  const applySiteTurn = vi.fn((site: SiteTurnChanges): AppliedSiteTurn => ({ applied: site.applied, undoMarker: marker, stale: false }));
  const stream = answering(view());
  const all: ChatDeps = {
    uiLocale: "en",
    stream,
    actions,
    uploadFile,
    storage,
    storageKey: "k",
    context: () => context,
    flush: flushEditor,
    applySiteTurn,
    canUndo: (m) => m === newest,
    undo,
    onStoreChanged,
    onCredits,
    makeId: () => `id${++id}`,
    ...deps,
  };
  const ai = createEditWithAiChat(all);
  const messages = () => ai.chat.store.getState().messages;
  return {
    ai,
    messages,
    deps: all,
    actions,
    uploadFile,
    storage,
    onStoreChanged,
    onCredits,
    flushEditor,
    applySiteTurn,
    marker,
    undo,
    setContext: (next: TurnContext) => void (context = next),
    setNewest: (next: object | null) => void (newest = next),
  };
}

const reply = (m: EditWithAiMessage | undefined) => m as Extract<EditWithAiMessage, { role: "assistant" }>;
const image = (name = "hero.jpg", size = 1000) => new File([new Uint8Array(size)], name, { type: "image/jpeg" });
const csv = (name = "products.csv") => new File(["a,b"], name, { type: "text/csv" });

describe("classifyFile", () => {
  it("accepts photos and product files, and refuses other types and big files", () => {
    expect(classifyFile({ name: "a.png", type: "image/png", size: 10 })).toEqual({ kind: "image" });
    expect(classifyFile({ name: "a.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: 10 })).toEqual({ kind: "file" });
    expect(classifyFile({ name: "a.pdf", type: "application/pdf", size: 10 })).toEqual({ kind: "file" });
    expect(classifyFile({ name: "a.gif", type: "image/gif", size: 10 })).toMatchObject({ error: "type" });
    expect(classifyFile({ name: "a.exe", type: "application/octet-stream", size: 10 })).toMatchObject({ error: "type" });
    expect(classifyFile({ name: "a.jpg", type: "image/jpeg", size: 6 * 1024 * 1024 })).toMatchObject({ error: "size" });
    expect(classifyFile({ name: "a.csv", type: "text/csv", size: 6 * 1024 * 1024 })).toMatchObject({ error: "size" });
  });
});

describe("try with the stronger AI (F-142i)", () => {
  it("keeps the offer on the view and resends the same turn, page and files with escalate", async () => {
    const failed = view({ reply: "Could not", rejected: [{ code: "invalid_code", index: 0 }], escalate: { points: 12 } });
    const { ai, deps, messages, setContext, flushEditor } = setup({ stream: answering(failed, view()) });
    ai.addFiles([image()]);
    await flush();
    setContext({ pageId: PAGE, contentLocale: "en", target: { kind: "page", sectionId: "s-hero" } });
    await ai.chat.send("Add a size table");
    expect(reply(messages().at(-1)).view).toMatchObject({ escalate: { points: 12 } });
    const first = (deps.stream as ReturnType<typeof vi.fn>).mock.calls[0]![0] as EditWithAiInput;
    expect(first).not.toHaveProperty("escalate");

    // The canvas moved on since: the resend still goes for the page, section and photo of the turn it repeats.
    setContext({ pageId: PAGE, contentLocale: "en" });
    ai.chat.resend({ escalate: true });
    await flush();
    const second = (deps.stream as ReturnType<typeof vi.fn>).mock.calls[1]![0] as EditWithAiInput;
    expect(second).toEqual({ ...first, history: expect.any(Array), escalate: true });
    expect(flushEditor).toHaveBeenCalledTimes(2);
  });

  it("drops a malformed offer", async () => {
    const { ai, messages } = setup({ stream: answering(view({ escalate: { points: 0 } })) });
    await ai.chat.send("x");
    expect(reply(messages().at(-1)).view).not.toHaveProperty("escalate");
  });
});

describe("sending with attachments", () => {
  it("uploads at once to the server-signed path, then streams the turn with those paths and the editor's page", async () => {
    const { ai, actions, uploadFile, deps, messages, setContext } = setup();
    ai.addFiles([image(), csv()]);
    expect(ai.composer.getState().attachments.map((a) => a.status)).toEqual(["uploading", "uploading"]);
    await flush();
    expect(actions.uploads).toHaveBeenCalledTimes(2);
    expect(uploadFile).toHaveBeenCalledTimes(2);
    expect(ai.composer.getState().attachments.map((a) => a.status)).toEqual(["ready", "ready"]);

    setContext({ pageId: PAGE, contentLocale: "en", target: { kind: "page", sectionId: "s-hero" } });
    ai.chat.setDraft("Use this photo");
    await ai.chat.send();
    expect(deps.stream).toHaveBeenCalledWith(
      {
        message: "Use this photo",
        uiLocale: "en",
        history: [],
        attachments: [
          { kind: "image", path: "seller/store/hero.jpg-0" },
          { kind: "file", path: "seller/store/products.csv-0", name: "products.csv" },
        ],
        pageId: PAGE,
        target: { kind: "page", sectionId: "s-hero" },
        contentLocale: "en",
      },
      expect.any(Object),
      expect.any(AbortSignal),
    );
    // The seller's message keeps what was sent with it: names and photo URLs, never the paths.
    expect(messages()[0]).toMatchObject({
      role: "user",
      text: "Use this photo",
      extra: { attachments: [{ kind: "image", name: "hero.jpg", url: "https://cdn/hero.jpg" }, { kind: "file", name: "products.csv" }] },
    });
    expect(JSON.stringify(messages()[0])).not.toContain("seller/store/");
    expect(ai.composer.getState().attachments).toEqual([]);
  });

  it("the seller's message keeps its attachments when the turn fails, and after a reload", async () => {
    const { ai, messages, storage, deps } = setup({ stream: answering("aiFailed") });
    ai.addFiles([image()]);
    await flush();
    await ai.chat.send("Use this photo");
    expect(messages().map((m) => m.role)).toEqual(["user", "error"]);
    expect(messages()[0]).toMatchObject({ extra: { attachments: [{ kind: "image", name: "hero.jpg", url: "https://cdn/hero.jpg" }] } });
    expect(storage.data.get("k")).not.toContain("seller/store/");
    const again = createEditWithAiChat({ ...deps, storage });
    expect(again.chat.store.getState().messages[0]).toMatchObject({ extra: { attachments: [{ name: "hero.jpg" }] } });
  });

  it("a failed save sends nothing and keeps the chips in the composer", async () => {
    const { ai, messages } = setup({ flush: vi.fn(async () => false) });
    ai.addFiles([image()]);
    await flush();
    await ai.chat.send("Use this photo");
    expect(messages()[0]).not.toHaveProperty("extra");
    expect(ai.composer.getState().attachments).toHaveLength(1);
  });

  it("a message without attachments keeps no extra", async () => {
    const { ai, messages } = setup();
    await ai.chat.send("Hi");
    expect(messages()[0]).not.toHaveProperty("extra");
  });

  it("waits for uploads still running, then sends by itself, about the page it was sent from", async () => {
    let release!: () => void;
    const { ai, deps, setContext } = setup({ uploadFile: vi.fn(() => new Promise<void>((resolve) => (release = resolve))) });
    ai.addFiles([image()]);
    setContext({ pageId: PAGE, contentLocale: "ar" });
    const sent = ai.chat.send("Hero");
    setContext({ pageId: "other", contentLocale: "en" });
    await flush();
    expect(ai.composer.getState().waitingUploads).toBe(true);
    expect(deps.stream).not.toHaveBeenCalled();
    release();
    await sent;
    expect(deps.stream).toHaveBeenCalledTimes(1);
    expect(deps.stream).toHaveBeenCalledWith(expect.objectContaining({ pageId: PAGE, contentLocale: "ar", attachments: [{ kind: "image", path: "seller/store/hero.jpg-0" }] }), expect.any(Object), expect.any(AbortSignal));
    expect(ai.composer.getState().waitingUploads).toBe(false);
  });

  it("Stop while waiting for uploads sends nothing and keeps the chips", async () => {
    let release!: () => void;
    const { ai, deps, flushEditor } = setup({ uploadFile: vi.fn(() => new Promise<void>((resolve) => (release = resolve))) });
    ai.addFiles([image()]);
    const sent = ai.chat.send("Hero");
    await flush();
    ai.chat.stop();
    await sent;
    expect(ai.composer.getState().waitingUploads).toBe(false);
    release();
    await flush();
    expect(deps.stream).not.toHaveBeenCalled();
    expect(flushEditor).not.toHaveBeenCalled();
    expect(ai.composer.getState().attachments).toHaveLength(1);
  });

  it("removing the last uploading chip sends at once", async () => {
    const { ai, deps } = setup({ uploadFile: vi.fn(() => new Promise<void>(() => {})) });
    ai.addFiles([image()]);
    const sent = ai.chat.send("Hello");
    await flush();
    ai.removeAttachment(ai.composer.getState().attachments[0]!.id);
    await sent;
    expect(deps.stream).toHaveBeenCalledWith(expect.objectContaining({ attachments: [] }), expect.any(Object), expect.any(AbortSignal));
  });

  it("shows type, size and count errors on their chips and never uploads them", async () => {
    const { ai, actions } = setup();
    ai.addFiles([new File(["x"], "a.gif", { type: "image/gif" }), image("big.jpg", 6 * 1024 * 1024), ...Array.from({ length: 7 }, (_, i) => image(`p${i}.jpg`))]);
    const chips = ai.composer.getState().attachments;
    expect(chips.map((c) => c.error ?? c.status)).toEqual(["type", "size", "uploading", "uploading", "uploading", "uploading", "uploading", "uploading", "tooMany"]);
    await flush();
    expect(actions.uploads).toHaveBeenCalledTimes(6);
  });

  it("marks a chip failed when the upload fails, and a removed chip is not sent", async () => {
    const { ai, deps } = setup({ uploadFile: vi.fn(async () => Promise.reject(new Error("net"))) });
    ai.addFiles([image()]);
    await flush();
    expect(ai.composer.getState().attachments[0]).toMatchObject({ status: "error", error: "upload" });
    ai.removeAttachment(ai.composer.getState().attachments[0]!.id);
    await ai.chat.send("Hello");
    expect(deps.stream).toHaveBeenCalledWith(expect.objectContaining({ attachments: [] }), expect.any(Object), expect.any(AbortSignal));
  });

  it("reports the server's refusal of an upload", async () => {
    const { ai } = setup({
      actions: {
        uploads: vi.fn(async () => ({ success: false as const, error: "uploadUnavailable" as const })),
        confirm: vi.fn(),
        cancel: vi.fn(),
      },
    });
    ai.addFiles([csv()]);
    await flush();
    expect(ai.composer.getState().attachments[0]).toMatchObject({ status: "error", error: "uploadUnavailable" });
  });
});

describe("a turn", () => {
  it("saves the editor first, applies the ops to the canvas, and keeps history for the next turn", async () => {
    const site = changes();
    const stream = answering(view({ siteChanges: site, creditsUsed: 1, creditsRemaining: 39, rejected: [{ code: "x" }] }), view());
    const { ai, flushEditor, applySiteTurn, onCredits, messages } = setup({ stream });
    await ai.chat.send("Change the hero");
    expect(flushEditor.mock.invocationCallOrder[0]!).toBeLessThan(vi.mocked(stream).mock.invocationCallOrder[0]!);
    expect(applySiteTurn).toHaveBeenCalledWith(site);
    expect(messages()[1]).toMatchObject({ role: "assistant", status: "done", text: "Done", creditsUsed: 1, view: { siteChanges: { lines: ["Changed the hero"] }, rejected: 1 } });
    expect(onCredits).toHaveBeenCalledWith(39);
    await ai.chat.send("And the title");
    expect(stream).toHaveBeenLastCalledWith(
      expect.objectContaining({ history: [{ role: "user", text: "Change the hero" }, { role: "assistant", text: "Done" }] }),
      expect.any(Object),
      expect.any(AbortSignal),
    );
  });

  it("streams the reply as it is written; the result replaces it with the full reply", async () => {
    let handlers!: AiStreamHandlers<EditWithAiTurnView>;
    let end!: () => void;
    const stream: EditWithAiStream = vi.fn((_body, h) => {
      handlers = h;
      return new Promise<void>((resolve) => (end = resolve));
    });
    const { ai, messages } = setup({ stream });
    const sent = ai.chat.send("Change the hero");
    await flush();
    handlers.onStep("writing");
    handlers.onDelta("Changing the ");
    handlers.onDelta("hero…");
    expect(messages()[1]).toMatchObject({ role: "assistant", status: "streaming", step: "writing", text: "Changing the hero…" });
    handlers.onResult(view({ reply: "I changed the hero." }));
    end();
    await sent;
    expect(messages()[1]).toMatchObject({ status: "done", text: "I changed the hero." });
  });

  it("doesn't call the server when the editor's edits can't be saved", async () => {
    const { ai, deps, applySiteTurn, messages } = setup({ flush: vi.fn(async () => false) });
    await ai.chat.send("Change the hero");
    expect(deps.stream).not.toHaveBeenCalled();
    expect(applySiteTurn).not.toHaveBeenCalled();
    expect(messages()[1]).toMatchObject({ role: "error", error: "draftChanged" });
    expect(ai.chat.store.getState().pending).toBe(false);
  });

  it("says so when the drafts changed meanwhile and nothing could be applied", async () => {
    const { ai, messages } = setup({
      stream: answering(view({ siteChanges: changes(), creditsUsed: 1 })),
      applySiteTurn: vi.fn((): AppliedSiteTurn => ({ applied: [], undoMarker: null, stale: true })),
    });
    await ai.chat.send("Change the hero");
    const last = reply(messages()[1]);
    expect(last).toMatchObject({ role: "assistant", creditsUsed: 1, view: { siteChanges: { lines: [], stale: true } } });
    expect(last.undoMarker).toBeUndefined();
    expect(ai.chat.canUndo(last)).toBe(false);
  });

  it("applies nothing for a store-data turn", async () => {
    const { ai, applySiteTurn, messages } = setup({ stream: answering(view({ route: "products", proposals: [proposal()] })) });
    await ai.chat.send("Add a mug");
    expect(applySiteTurn).not.toHaveBeenCalled();
    expect(messages()[1]).toMatchObject({ view: { siteChanges: null, proposals: [{ actionId: ACTION, status: "pending" }] } });
  });

  it("shows an error message for a refused turn, and no credits left", async () => {
    const { ai, onCredits, messages } = setup({ stream: answering("aiNoCredits") });
    await ai.chat.send("Hi");
    expect(messages()[1]).toMatchObject({ role: "error", error: "aiNoCredits" });
    expect(onCredits).toHaveBeenCalledWith(0);
    expect(ai.chat.store.getState().pending).toBe(false);
  });

  it("Stop ignores the late answer: nothing is applied", async () => {
    let handlers!: AiStreamHandlers<EditWithAiTurnView>;
    let end!: () => void;
    let aborted = false;
    const stream: EditWithAiStream = vi.fn((_body, h, signal) => {
      handlers = h;
      signal.addEventListener("abort", () => (aborted = true));
      return new Promise<void>((resolve) => (end = resolve));
    });
    const { ai, applySiteTurn, messages } = setup({ stream });
    const sent = ai.chat.send("Change the hero");
    await flush();
    expect(ai.chat.store.getState().pending).toBe(true);
    ai.chat.stop();
    expect(aborted).toBe(true);
    expect(ai.chat.store.getState().pending).toBe(false);
    handlers.onResult(view({ siteChanges: changes({ target: { kind: "header" } }) }));
    end();
    await sent;
    expect(messages().map((m) => m.role)).toEqual(["user", "notice"]);
    expect(applySiteTurn).not.toHaveBeenCalled();
  });

  it("Stop while the editor is still saving never reaches the server", async () => {
    let saved!: (ok: boolean) => void;
    const { ai, deps } = setup({ flush: vi.fn(() => new Promise<boolean>((resolve) => (saved = resolve))) });
    const sent = ai.chat.send("Change the hero");
    await flush();
    ai.chat.stop();
    saved(true);
    await sent;
    expect(deps.stream).not.toHaveBeenCalled();
  });
});

describe("follow-up suggestions and links", () => {
  it("keeps the reply's suggestions and links, and shows suggestions only under the newest reply", async () => {
    const { ai, messages } = setup({
      stream: answering(view({ suggestions: ["Shorten the headline", "Make the button bigger"], links: [{ key: "coupons", href: "/coupons" }] }), view({ suggestions: [] })),
    });
    await ai.chat.send("Improve the hero");
    expect(messages()[1]).toMatchObject({ suggestions: ["Shorten the headline", "Make the button bigger"], view: { links: [{ key: "coupons", href: "/coupons" }] } });
    expect(activeAiSuggestions(ai.chat.store.getState())).toEqual(["Shorten the headline", "Make the button bigger"]);
    await ai.chat.send("Thanks");
    expect(activeAiSuggestions(ai.chat.store.getState())).toEqual([]);
  });

  it("never keeps a link that isn't a dashboard path", async () => {
    expect(cleanLinks([{ key: "coupons", href: "/coupons" }, { key: "nope", href: "/x" }, { key: "orders", href: "https://evil.example" }, { key: "orders", href: "//evil.example" }, { key: "apps", href: "/stores/s1/apps" }, { key: "blog", href: "/stores/s1/website/blog" }])).toEqual([
      { key: "coupons", href: "/coupons" },
      { key: "apps", href: "/stores/s1/apps" },
    ]);
    const { ai, messages } = setup({ stream: answering(view({ links: [{ key: "orders", href: "javascript:alert(1)" as "/x" }] })) });
    await ai.chat.send("Hi");
    expect(reply(messages()[1]).view?.links).toEqual([]);
  });
});

describe("undo", () => {
  const withChanges = (deps: Partial<ChatDeps> = {}) => setup({ stream: answering(view({ siteChanges: changes({ target: { kind: "footer" } }) })), ...deps });

  it("offers Undo while the turn is the editor's newest step, and undoes that step", async () => {
    const { ai, messages, undo, marker, setNewest } = withChanges();
    await ai.chat.send("Edit the footer");
    const last = reply(messages()[1]);
    expect(ai.chat.canUndo(last)).toBe(true);
    ai.chat.undo(last);
    expect(undo).toHaveBeenCalledWith(marker);
    setNewest(null);
    expect(ai.chat.canUndo(last)).toBe(false);
  });

  it("keeps the step in memory only: after a reload the change stays and Undo is not offered", async () => {
    const { ai, storage, deps } = withChanges();
    await ai.chat.send("Edit the footer");
    expect(storage.data.get("k")).not.toContain("undo");
    const again = createEditWithAiChat({ ...deps, storage });
    const restored = reply(again.chat.store.getState().messages[1]);
    expect(restored).toMatchObject({ view: { siteChanges: { lines: ["Changed the hero"] } } });
    expect(again.chat.canUndo(restored)).toBe(false);
  });
});

describe("confirm cards", () => {
  const withProposal = () => setup({ stream: answering(view({ route: "products", proposals: [proposal()] })) });

  it("Confirm runs the action, shows the product it made, tells the page and updates the credits", async () => {
    const { ai, actions, onStoreChanged, onCredits, messages } = withProposal();
    await ai.chat.send("Add a mug");
    await ai.confirm(ACTION);
    expect(actions.confirm).toHaveBeenCalledWith(ACTION);
    expect(messages()[1]).toMatchObject({ view: { proposals: [{ status: "done", product: { id: "p1", live: false }, creditsUsed: 1 }] } });
    expect(onStoreChanged).toHaveBeenCalledWith("create_product", "products");
    expect(onCredits).toHaveBeenCalledWith(39);
    // Once only.
    await ai.confirm(ACTION);
    expect(actions.confirm).toHaveBeenCalledTimes(1);
  });

  it("an expired card can't be confirmed again; a busy one can", async () => {
    const { ai, actions, messages } = withProposal();
    vi.mocked(actions.confirm).mockResolvedValueOnce({ success: false, error: "actionRunning" }).mockResolvedValueOnce({ success: false, error: "actionExpired" });
    await ai.chat.send("Add a mug");
    await ai.confirm(ACTION);
    expect(messages()[1]).toMatchObject({ view: { proposals: [{ status: "pending", error: "actionRunning" }] } });
    await ai.confirm(ACTION);
    expect(messages()[1]).toMatchObject({ view: { proposals: [{ status: "failed", error: "actionExpired" }] } });
  });

  it("Cancel calls the cancel action", async () => {
    const { ai, actions, onStoreChanged, messages } = withProposal();
    await ai.chat.send("Add a mug");
    await ai.cancel(ACTION);
    expect(actions.cancel).toHaveBeenCalledWith(ACTION);
    expect(messages()[1]).toMatchObject({ view: { proposals: [{ status: "cancelled" }] } });
    expect(onStoreChanged).not.toHaveBeenCalled();
  });

  it("an unknown card does nothing", async () => {
    const { ai, actions } = withProposal();
    await ai.chat.send("Add a mug");
    await ai.confirm("act_bbbbbbbbbbbbbbbbbbbbbb");
    expect(actions.confirm).not.toHaveBeenCalled();
  });
});

describe("sessionStorage", () => {
  it("keeps the chat and draft per store and restores them, with work in flight idle again", async () => {
    const { ai, storage, deps } = setup({ stream: answering(view({ proposals: [proposal()] })) });
    await ai.chat.send("Add a mug");
    ai.chat.setDraft("unsent text");
    const saved = JSON.parse(storage.data.get("k")!);
    saved.messages[1].view.proposals[0].status = "confirming";
    const again = createEditWithAiChat({ ...deps, storage: memoryStorage({ k: JSON.stringify(saved) }) });
    expect(again.chat.store.getState().draft).toBe("unsent text");
    expect(again.chat.store.getState().messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(again.chat.store.getState().messages[1]).toMatchObject({ view: { proposals: [{ status: "pending" }] } });
  });

  it("caps the stored chat at the last 50 messages", async () => {
    const { ai, storage } = setup();
    for (let i = 0; i < 30; i++) await ai.chat.send(`t${i}`);
    expect(JSON.parse(storage.data.get("k")!).messages).toHaveLength(AI_CHAT_MAX_MESSAGES);
  });

  it("reads a chat stored before AiChat: replies with their cards, and the old undo token dropped", () => {
    const old = {
      messages: [
        { id: "u", role: "user", text: "Add a mug", attachments: [{ kind: "file", name: "a.csv" }] },
        { id: "a", role: "assistant", text: "Done", siteChanges: { lines: ["Changed the hero"], undoToken: "t".repeat(24) }, proposals: [{ ...proposal(), status: "confirming" }], cards: [], rejected: 2, creditsUsed: 1, suggestions: ["Next"], links: [{ key: "coupons", href: "/coupons" }] },
        { id: "e", role: "error", error: "generic" },
      ],
      draft: "d",
    };
    const { deps } = setup();
    const restored = createEditWithAiChat({ ...deps, storage: memoryStorage({ k: JSON.stringify(old) }) });
    const messages = restored.chat.store.getState().messages;
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "error"]);
    expect(messages[0]).toEqual({ id: "u", role: "user", text: "Add a mug", extra: { attachments: [{ kind: "file", name: "a.csv" }] } });
    expect(messages[1]).toMatchObject({
      status: "done",
      text: "Done",
      creditsUsed: 1,
      suggestions: ["Next"],
      view: { siteChanges: { lines: ["Changed the hero"] }, proposals: [{ status: "pending" }], rejected: 2, links: [{ key: "coupons", href: "/coupons" }] },
    });
    expect(JSON.stringify(messages)).not.toContain("undoToken");
    expect(restored.chat.store.getState().draft).toBe("d");
    expect(migrateStoredChat("{not json")).toBe("{not json");
  });

  it("reads a stored view defensively", () => {
    expect(normalizeView(null)).toEqual({ siteChanges: null, proposals: [], cards: [], rejected: 0, links: [] });
    expect(
      normalizeView({
        siteChanges: { lines: ["a", 5] },
        proposals: [{ actionId: 5 }, { ...proposal(), status: "weird" }],
        cards: [{ href: 1 }],
        rejected: -3,
        links: [{ key: "orders", href: "https://evil.example" }],
      }),
    ).toMatchObject({ siteChanges: { lines: ["a"] }, proposals: [{ status: "pending" }], cards: [], rejected: 0, links: [] });
  });

  it("restores an import card only with a dashboard path, never another site", () => {
    const card = { fileName: "p.csv", fileRef: "r" };
    const good = `/stores/${PAGE}/products/add/from-file?aiFile=${encodeURIComponent("s/t/p (1).csv")}`;
    const out = normalizeView({
      cards: [
        { ...card, href: good },
        { ...card, href: "https://evil.example/x" },
        { ...card, href: "//evil.example/x" },
        { ...card, href: "javascript:alert(1)" },
      ],
    });
    expect(out.cards.map((c) => ("href" in c ? c.href : null))).toEqual([good]);
  });

  it("restores the translate and builder cards with their own fields only", () => {
    const out = normalizeView({
      cards: [
        { kind: "translate_site", batches: 2, credits: 2, extra: "x" },
        { kind: "translate_site", batches: 0, credits: 0 },
        { kind: "translate_site", batches: "2", credits: 2 },
        { kind: "translate_site", batches: 1.5, credits: 2 },
        { kind: "open_builder", href: "/ai-builder" },
        { kind: "open_builder", href: "https://evil.example/ai-builder" },
        { kind: "open_builder", href: "/settings" },
        { kind: "made_up", href: "/ai-builder" },
      ],
    });
    expect(out.cards).toEqual([
      { kind: "translate_site", batches: 2, credits: 2 },
      { kind: "open_builder", href: "/ai-builder" },
    ]);
  });

  it("reads a message's attachments defensively", () => {
    expect(sentAttachmentsOf(undefined)).toEqual([]);
    expect(
      sentAttachmentsOf({ attachments: [{ kind: "image", name: "x.jpg", url: "https://cdn/x.jpg" }, { kind: "image", name: "y.jpg", url: "javascript:alert(1)" }, { kind: "exe", name: "x" }, "bad"] }),
    ).toEqual([{ kind: "image", name: "x.jpg", url: "https://cdn/x.jpg" }, { kind: "image", name: "y.jpg" }]);
  });

  it("works without storage", async () => {
    const { ai, messages } = setup({ storage: { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } } });
    await ai.chat.send("Hi");
    expect(messages()).toHaveLength(2);
  });

  it("Clear empties the chat and the composer", async () => {
    const { ai, messages } = setup({ uploadFile: vi.fn(() => new Promise<void>(() => {})) });
    await ai.chat.send("Hi");
    ai.addFiles([image()]);
    ai.clear();
    expect(messages()).toEqual([]);
    expect(ai.composer.getState().attachments).toEqual([]);
  });
});

describe("afterStoreChange (F-142 W4)", () => {
  const editorFake = (saved = true) => ({ flush: vi.fn(async () => saved), refreshData: vi.fn() });

  it("saves the pending edits and reloads after a pages, brand or design change", async () => {
    for (const skill of ["pages", "brand", "design"]) {
      const editor = editorFake();
      const reload = vi.fn();
      await afterStoreChange(editor, skill, reload);
      expect(editor.flush).toHaveBeenCalledTimes(1);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(editor.refreshData).not.toHaveBeenCalled();
    }
  });

  it("never reloads when the save fails, so no edit is lost", async () => {
    const reload = vi.fn();
    await afterStoreChange(editorFake(false), "pages", reload);
    await afterStoreChange({ flush: vi.fn(async () => { throw new Error("x"); }), refreshData: vi.fn() }, "brand", reload);
    expect(reload).not.toHaveBeenCalled();
  });

  it("only refreshes the catalog after a products, settings or shipping change", async () => {
    for (const skill of ["products", "settings", "shipping"]) {
      const editor = editorFake();
      const reload = vi.fn();
      await afterStoreChange(editor, skill, reload);
      expect(editor.refreshData).toHaveBeenCalledTimes(1);
      expect(editor.flush).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
    }
    await afterStoreChange(null, "pages", vi.fn());
  });
});

describe("the last change's place (F-153)", () => {
  const bodies = (deps: ChatDeps) => vi.mocked(deps.stream).mock.calls.map(([body]) => body);
  const hero = { kind: "page" as const, sectionId: "s-hero" };

  it("goes with the next message on the same page, across a question in between", async () => {
    const { ai, deps } = setup({ stream: answering(view({ siteChanges: changes() }), view({ route: "advice" }), view()), hasTarget: () => true });
    await ai.chat.send("Change the hero");
    await ai.chat.send("Is it good?");
    await ai.chat.send("Make it bigger");
    expect(bodies(deps).map((b) => b.lastTarget)).toEqual([undefined, hero, hero]);
  });

  it("isn't sent with a section selected, on another page, once it is gone, or after a change of several sections", async () => {
    let exists = true;
    const { ai, deps, setContext } = setup({ stream: answering(view({ siteChanges: changes() }), view(), view(), view({ siteChanges: changes({ changed: null }) }), view()), hasTarget: () => exists });
    await ai.chat.send("one");
    setContext({ pageId: PAGE, target: { kind: "header" } });
    await ai.chat.send("two");
    setContext({ pageId: "33333333-3333-4333-8333-333333333333" });
    await ai.chat.send("three");
    setContext({ pageId: PAGE });
    exists = false;
    await ai.chat.send("four");
    exists = true;
    await ai.chat.send("five");
    for (const body of bodies(deps)) expect(body).not.toHaveProperty("lastTarget");
  });

  it("isn't sent right after a products or settings card: 'it' is then that", async () => {
    const card = { proposals: [{ actionId: "act_1", tool: "create_product", skill: "products", card: { title: "t", lines: [], risk: "normal" }, credits: 0, expiresAt: "" }] } as never;
    const { ai, deps } = setup({ stream: answering(view({ siteChanges: changes() }), view(card), view()), hasTarget: () => true });
    await ai.chat.send("one");
    await ai.chat.send("add a product");
    await ai.chat.send("make it cheaper");
    expect(bodies(deps)[1]).toHaveProperty("lastTarget");
    expect(bodies(deps)[2]).not.toHaveProperty("lastTarget");
  });

  it("is read back defensively", () => {
    const site = (patch: object) => normalizeView({ siteChanges: { lines: ["x"], ...patch } }).siteChanges;
    expect(site({ pageId: PAGE, changed: hero })).toEqual({ lines: ["x"], pageId: PAGE, changed: hero });
    expect(site({ pageId: PAGE, changed: { kind: "page", sectionId: "<b>" } })).toEqual({ lines: ["x"], pageId: PAGE, changed: null });
    expect(site({ pageId: "../x", changed: hero })).toEqual({ lines: ["x"] });
  });
});

describe("try again (F-153)", () => {
  it("only for errors that can pass", () => {
    expect(["aiFailed", "generic", "rateLimited", "draftChanged"].every(canRetryError)).toBe(true);
    expect(["aiNoCredits", "aiDailyLimit", "readOnly", "notFound", "invalidInput"].some(canRetryError)).toBe(false);
  });

  it("sends the same turn with its photo, one seller message, and leaves the next message's photo alone", async () => {
    const { ai, deps, messages } = setup({ stream: answering("aiFailed", view()) });
    ai.addFiles([image("first.jpg")]);
    await flush();
    await ai.chat.send("Use this photo");
    ai.addFiles([image("next.jpg")]);
    ai.chat.setDraft("next message");
    await flush();
    ai.chat.retry();
    await flush();
    const calls = vi.mocked(deps.stream).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1]![0]).toEqual(calls[0]![0]);
    expect(messages().map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(ai.composer.getState().attachments.map((a) => a.name)).toEqual(["next.jpg"]);
    expect(ai.chat.store.getState().draft).toBe("next message");
  });

  it("after a failed save, sends the chips still in the box", async () => {
    let saves = false;
    const { ai, deps } = setup({ flush: vi.fn(async () => saves) });
    ai.addFiles([image()]);
    await flush();
    await ai.chat.send("Use this photo");
    saves = true;
    ai.chat.retry();
    await flush();
    expect(deps.stream).toHaveBeenCalledWith(expect.objectContaining({ message: "Use this photo", attachments: [{ kind: "image", path: "seller/store/hero.jpg-0" }] }), expect.any(Object), expect.any(AbortSignal));
  });
});

describe("photos added while a turn waits", () => {
  it("belong to the next message", async () => {
    const releases: (() => void)[] = [];
    const { ai, deps } = setup({ uploadFile: vi.fn(() => new Promise<void>((resolve) => releases.push(resolve))) });
    ai.addFiles([image("mine.jpg")]);
    const sent = ai.chat.send("Hero");
    await flush();
    ai.addFiles([image("later.jpg")]);
    await flush();
    releases[0]!();
    await sent;
    expect(vi.mocked(deps.stream).mock.calls[0]![0].attachments).toHaveLength(1);
    expect(ai.composer.getState().attachments.map((a) => a.name)).toEqual(["later.jpg"]);
  });
});

describe("pastedFiles", () => {
  const paste = (text: string, files: File[]) => ({ getData: () => text, files: files as unknown as FileList });
  it("takes a screenshot, and leaves pastes that carry text (Excel, Word) to the box", () => {
    const shot = image("image.png");
    expect(pastedFiles(paste("", [shot]))).toEqual([shot]);
    expect(pastedFiles(paste("A1\tB1", [shot]))).toEqual([]);
    expect(pastedFiles(paste("hello", []))).toEqual([]);
    expect(pastedFiles(null)).toEqual([]);
  });
});

describe("where the chat is kept", () => {
  const at = (now: number, stores: { local: ReturnType<typeof memoryStorage>; session: ReturnType<typeof memoryStorage> }, accountId?: string, storeId = "st") =>
    createChatStorage({ ...stores, storeId, now: () => now, ...(accountId && { accountId }) });

  it("30 days in the browser, per account and store", () => {
    const stores = { local: memoryStorage(), session: memoryStorage() };
    at(1000, stores, "u1").setItem("k", "chat");
    expect(at(1000 + CHAT_KEEP_MS - 1, stores, "u1").getItem("k")).toBe("chat");
    expect(at(1000, stores, "u2").getItem("k")).toBeNull();
    expect(at(1000, stores, "u1", "other").getItem("k")).toBeNull();
    expect(at(1000 + CHAT_KEEP_MS, stores, "u1").getItem("k")).toBeNull();
    expect(stores.local.data.size).toBe(0);
  });

  it("moves the tab's older copy once; without an account it stays in the tab", () => {
    const stores = { local: memoryStorage(), session: memoryStorage({ [chatStorageKey("st")]: "old" }) };
    expect(at(1, stores).getItem("k")).toBe("old");
    expect(stores.local.data.size).toBe(0);
    expect(at(1, stores, "u1").getItem("k")).toBe("old");
    expect(stores.session.data.size).toBe(0);
    expect(at(2, stores, "u1").getItem("k")).toBe("old");
  });

  it("ignores a malformed copy, writes the same text once, and never throws", () => {
    const stores = { local: memoryStorage({ [accountChatKey("u1", "st")]: "{nope" }), session: memoryStorage() };
    const kept = at(1, stores, "u1");
    expect(kept.getItem("k")).toBeNull();
    const write = vi.spyOn(stores.local, "setItem");
    kept.setItem("k", "a");
    kept.setItem("k", "a");
    expect(write).toHaveBeenCalledTimes(1);
    const full = () => {
      throw new Error("quota");
    };
    const blocked = createChatStorage({ local: { getItem: full, setItem: full, removeItem: full }, session: null, accountId: "u1", storeId: "st" });
    expect(blocked.getItem("k")).toBeNull();
    expect(() => blocked.setItem("k", "x")).not.toThrow();
  });
});

it("a stored photo card comes back with known places and photos only", () => {
  const slot = { kind: "node", sectionId: "s-hero", nodeId: "n-img" };
  const photo = { kind: "stock", id: "1", thumbUrl: "https://images.pexels.com/1.jpg", alt: "", photographer: "Sam", pageUrl: "https://www.pexels.com/photo/1/" };
  const card = { kind: "pick_photos", photos: { part: "page", pageId: null, places: [{ slot, label: "Hero", photos: [photo, { ...photo, thumbUrl: "https://evil.example/1.jpg" }] }] } };
  expect(normalizeView({ cards: [card, { kind: "pick_photos", photos: { places: [{ slot: { kind: "x" } }] } }, { kind: "pick_photos" }] }).cards).toEqual([
    { kind: "pick_photos", photos: { part: "page", pageId: null, places: [{ slot, label: "Hero", photos: [photo] }] } },
  ]);
});
