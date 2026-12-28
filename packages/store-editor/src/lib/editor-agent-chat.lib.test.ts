import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { applySectionOps, type SectionOp } from "@workspace/store-sections/agent";
import { joinSectionFile } from "@workspace/store-sections/code-file";
import { findNode } from "@workspace/store-sections/render";
import type { EditorAgentTurnInput, EditorAgentTurnView } from "../adapter.types";
import type { AiChatTransport } from "../ai-chat/ai-chat.types";
import type { EditorResult } from "../editor.dto";
import { codePreviewInput, createCodePreviewRunner, createCodePreviewStore, previewKey } from "../code/code-preview.lib";
import { createEditorStore } from "../state/editor.store";
import { buildAgentTurnInput, createAgentChat, placeAgentPhoto, type AgentHost, type AgentPreviewSink, type AgentSidebarView } from "./editor-agent-chat.lib";
import { mentionOf, type AgentMention } from "./editor-agent.lib";
import { getInstance, refOf } from "./editor-selection.lib";

const PAGE_ID = "6f1c3c7e-1f7a-4a4b-9d43-6f4c0e0d2a11";

const hero = (id: string): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [
    {
      id: `${id}-root`,
      type: "section",
      props: { label: `Hero ${id}` },
      children: [{ id: `${id}-title`, type: "heading", props: { text: "أهلا", level: "h2" }, children: [] }],
    },
  ],
});

const FILE = joinSectionFile({
  source: "<div class=\"faq\"><h2>{{ section.settings.title }}</h2></div>",
  css: ".faq { padding: 8px; }",
  schema: { name: "FAQ", settings: [{ type: "text", id: "title", label: "Title", default: "FAQ" }] },
});

type Turn = (input: EditorAgentTurnInput) => Promise<EditorResult<EditorAgentTurnView>>;

function setup() {
  const store = createEditorStore({
    pages: [{ id: PAGE_ID, slug: "", isHome: true, name: { ar: "الرئيسية", en: "Home" }, seo: {}, showInNav: true, content: { sections: [hero("s-a"), hero("s-b")] }, version: 1 }],
    header: { ...hero("s-h"), id: "header-1" },
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
  });
  const dock = createAgentChat(store);
  const contexts = { page: "Home", header: "Header", footer: "Footer" };
  const mention = () => {
    const s = store.getState();
    const sel = s.selection;
    const instance = sel ? getInstance({ content: s.pages[0]!.content, header: s.header, footer: s.footer }, refOf(sel)) : null;
    return mentionOf(sel, instance, "en", contexts);
  };
  /** Sends one turn as the dock does: the context first, then the chat's send. */
  const send = (
    message: string,
    opts: { turn?: Turn; transport?: AiChatTransport<EditorAgentTurnView>; uiLocale?: "ar" | "en"; mention?: AgentMention | null; preview?: AgentPreviewSink },
  ) => {
    const agent = { turn: opts.turn ?? (async () => ({ success: false, error: "generic" })), ...(opts.transport && { transport: opts.transport }) } as AgentHost;
    dock.setContext({ agent, uiLocale: opts.uiLocale ?? "en", mention: opts.mention ?? null, preview: opts.preview ?? null });
    return dock.chat.send(message);
  };
  const messages = () => dock.chat.store.getState().messages;
  const sections = () => store.getState().pages[0]!.content.sections;
  return { store, dock, chat: dock.chat, send, messages, mention, sections };
}

const view = (extra: Partial<EditorAgentTurnView> = {}): EditorAgentTurnView => ({
  reply: "Done.",
  ops: [],
  applied: [],
  rejected: [],
  previews: {},
  creditsUsed: 0,
  ...extra,
});

/** The host's side: normalises the model's ops against the sent content (as `turn.server.ts` does). */
function normalise(content: { sections: SectionInstance[] }, ops: unknown[], target: EditorAgentTurnInput["target"]): SectionOp[] {
  let n = 0;
  return applySectionOps(content, ops, { target, defaultLocale: "ar", allowCode: true, makeId: (k) => `${k === "section" ? "s" : "n"}-srv${++n}` }).applied.map((a) => a.op);
}

const lastView = (messages: ReturnType<ReturnType<typeof setup>["messages"]>) => {
  const last = messages.at(-1);
  return last?.role === "assistant" ? (last.view as AgentSidebarView) : undefined;
};

describe("agent chat turns", () => {
  it("sends the unsaved section of the selection, the outline, the page and the history", async () => {
    const { store, send, mention, sections } = setup();
    const turn = vi.fn(async (_input: EditorAgentTurnInput): Promise<EditorResult<EditorAgentTurnView>> => ({ success: true, data: view({ reply: "First answer" }) }));
    // An unsaved edit to the section, then a click on one of its elements.
    store.getState().editSection({ target: "page", sectionId: "s-b" }, (i) => ({ ...i, customCss: "a{color:red}" }));
    store.getState().select({ target: "page", sectionId: "s-b", nodeId: "s-b-title" });
    store.getState().setLocale("en");

    await send("make it bigger", { turn, mention: mention() });
    await send("and red", { turn, mention: mention() });

    const first = turn.mock.calls[0]![0];
    expect(first).toMatchObject({
      message: "make it bigger",
      uiLocale: "en",
      contentLocale: "en",
      pageId: PAGE_ID,
      target: { kind: "page", sectionId: "s-b" },
      outline: [
        { id: "s-a", name: "Hero s-a", kind: "tree" },
        { id: "s-b", name: "Hero s-b", kind: "tree" },
      ],
      history: [],
    });
    expect(first.section).toEqual(sections()[1]);
    expect((first.section as SectionInstance).customCss).toBe("a{color:red}");
    const second = turn.mock.calls[1]![0];
    expect(second.history).toEqual([
      { role: "user", text: "make it bigger" },
      { role: "assistant", text: "First answer" },
    ]);
  });

  it("streams through the host's transport when it has one, with the same input as the server action", async () => {
    const { store, send, mention, messages } = setup();
    store.getState().select({ target: "page", sectionId: "s-a" });
    const turn = vi.fn<Turn>();
    const transport = vi.fn<AiChatTransport<EditorAgentTurnView>>(async (_input, handlers) => {
      handlers.onStep("writing");
      handlers.onDelta("Stream");
      handlers.onResult(view({ reply: "Streamed answer" }));
    });
    await send("hi", { turn, transport, mention: mention() });
    expect(turn).not.toHaveBeenCalled();
    const [input] = transport.mock.calls[0]!;
    const body = { message: input.message, history: input.history, ...(input.extra as object) };
    expect(body).toMatchObject({ message: "hi", uiLocale: "en", contentLocale: "ar", pageId: PAGE_ID, target: { kind: "page", sectionId: "s-a" }, history: [] });
    expect((body as EditorAgentTurnInput).section).toMatchObject({ id: "s-a" });
    expect(messages().at(-1)).toMatchObject({ role: "assistant", status: "done", text: "Streamed answer" });
  });

  it("Try with the stronger AI: the resent turn sends the same input with escalate (F-142i)", async () => {
    const { store, send, chat, mention } = setup();
    store.getState().select({ target: "page", sectionId: "s-a" });
    const transport = vi.fn<AiChatTransport<EditorAgentTurnView>>(async (_input, handlers) => handlers.onResult(view({ reply: "Could not", rejected: [{ index: 0, code: "invalid_code" }], escalate: { points: 12 } })));
    await send("add a table", { transport, mention: mention() });
    expect(transport.mock.calls[0]![0].extra).not.toHaveProperty("escalate");
    chat.resend({ escalate: true });
    await vi.waitFor(() => expect(transport).toHaveBeenCalledTimes(2));
    const input = transport.mock.calls[1]![0];
    expect(input.message).toBe("add a table");
    expect(input.extra).toMatchObject({ escalate: true, target: { kind: "page", sectionId: "s-a" }, pageId: PAGE_ID });
  });

  it("targets the page, with no section, when nothing is selected or the chip was removed", async () => {
    const { send } = setup();
    const turn = vi.fn(async (_input: EditorAgentTurnInput): Promise<EditorResult<EditorAgentTurnView>> => ({ success: true, data: view() }));
    await send("add an FAQ section at the end", { turn, uiLocale: "ar" });
    const input = turn.mock.calls[0]![0];
    expect(input.target).toEqual({ kind: "page" });
    expect(input).not.toHaveProperty("section");
  });

  it("sends the header instance for a header selection", async () => {
    const { store, send, mention } = setup();
    const turn = vi.fn(async (_input: EditorAgentTurnInput): Promise<EditorResult<EditorAgentTurnView>> => ({ success: true, data: view() }));
    store.getState().select({ target: "header", nodeId: "s-h-title" });
    await send("hi", { turn, mention: mention() });
    const input = turn.mock.calls[0]![0];
    expect(input.target).toEqual({ kind: "header" });
    expect((input.section as SectionInstance).id).toBe("header-1");
  });

  it("applies the ops as one undo step, selects the section, and Undo reverts exactly that step", async () => {
    const { store, chat, send, messages, mention, sections } = setup();
    store.getState().select({ target: "page", sectionId: "s-b", nodeId: "s-b-title" });
    const before = structuredClone(sections());
    const pastBefore = store.getState().past.length;
    const ops = [
      { op: "set_text", sectionId: "s-b", nodeId: "s-b-title", prop: "text", ar: "عنوان جديد", en: "New title" },
      { op: "set_style", sectionId: "s-b", nodeId: "s-b-title", style: { fontSize: "4xl" } },
    ];
    const normalised = normalise({ sections: before }, ops, { kind: "page", sectionId: "s-b" });
    const turn = async (): Promise<EditorResult<EditorAgentTurnView>> => ({
      success: true,
      data: view({ ops: normalised, applied: ["Changed a text", "Changed the style"], creditsUsed: 1 }),
    });
    await send("bigger title", { turn, mention: mention() });

    const title = findNode(sections()[1]!.componentTree!, "s-b-title")!;
    expect(title.props.text).toBe("عنوان جديد");
    expect((title.props.translations as Record<string, Record<string, string>>).en!.text).toBe("New title");
    expect(store.getState().past.length).toBe(pastBefore + 1);
    expect(store.getState().dirtyPages[PAGE_ID]).toBe(true);
    expect(store.getState().selection).toEqual({ target: "page", sectionId: "s-b" });

    const reply = messages().at(-1)!;
    expect(reply).toMatchObject({ role: "assistant", status: "done", text: "Done.", creditsUsed: 1 });
    expect(lastView(messages())?.outcome).toEqual({ applied: ["Changed a text", "Changed the style"], stale: false });
    expect(chat.canUndo(reply)).toBe(true);
    chat.undo(reply);
    expect(sections()).toEqual(before);
    expect(chat.canUndo(reply)).toBe(false);
  });

  it("hides Undo once another edit is the latest step", async () => {
    const { store, chat, send, messages, sections } = setup();
    const ops = normalise({ sections: sections() }, [{ op: "remove_section", sectionId: "s-a" }], { kind: "page" });
    await send("remove the first", { turn: async () => ({ success: true, data: view({ ops, applied: ["Removed the section"] }) }) });
    const reply = messages().at(-1)!;
    expect(sections().map((s) => s.id)).toEqual(["s-b"]);
    expect(chat.canUndo(reply)).toBe(true);
    store.getState().editSection({ target: "page", sectionId: "s-b" }, (i) => ({ ...i, customCss: "b{}" }));
    expect(chat.canUndo(reply)).toBe(false);
    chat.undo(reply);
    expect(sections()[0]!.customCss).toBe("b{}");
  });

  it("puts the host's code previews in the canvas's preview store (no preview call)", async () => {
    const { store, send, sections } = setup();
    const ops = normalise({ sections: sections() }, [{ op: "add_code_section", after: "end", file: FILE, name: "FAQ" }], { kind: "page" });
    const nodeId = (ops[0] as { newNodeId: string }).newNodeId;
    const sectionId = (ops[0] as { newSectionId: string }).newSectionId;
    // The host's props for the node: what its own apply wrote.
    const hostContent = applySectionOps({ sections: sections() }, ops, { target: { kind: "page" }, defaultLocale: "ar", allowCode: true });
    const hostProps = findNode(hostContent.content.sections.at(-1)!.componentTree!, nodeId)!.props;
    const previewStore = createCodePreviewStore();
    const preview = vi.fn();
    const runner = createCodePreviewRunner({ preview, store: previewStore });
    const target = { locale: "ar" as const, pageId: PAGE_ID };

    await send("add an FAQ", {
      turn: async () => ({
        success: true,
        data: view({ ops, applied: ["Added a new section «FAQ»"], previews: { [nodeId]: { html: "<div class=\"faq\"><h2>FAQ</h2></div>", css: "[data-node-id] .faq{padding:8px}", props: hostProps } } }),
      }),
      preview: { runner, target },
    });

    const added = sections().find((s) => s.id === sectionId)!;
    expect(added).toBeDefined();
    expect(store.getState().selection).toEqual({ target: "page", sectionId });
    const node = findNode(added.componentTree!, nodeId)!;
    expect(node.props).toEqual(hostProps);
    const entry = previewStore.getState().entries[nodeId]!;
    expect(entry).toMatchObject({ status: "ready", html: "<div class=\"faq\"><h2>FAQ</h2></div>", css: "[data-node-id] .faq{padding:8px}" });
    expect(entry.key).toBe(previewKey(codePreviewInput(node, target)));
    // The canvas asks for the same input: nothing is sent.
    runner.request(codePreviewInput(node, target));
    expect(preview).not.toHaveBeenCalled();
  });

  it("stores the code node's props as the host normalised them", async () => {
    const { send, sections } = setup();
    const ops = normalise({ sections: sections() }, [{ op: "add_code_section", file: FILE }], { kind: "page" });
    const nodeId = (ops[0] as { newNodeId: string }).newNodeId;
    const hostProps = { apiVersion: 1, source: "<p>host</p>", css: "", schema: { name: "FAQ", settings: [] }, settings: {}, blocks: [], name: "FAQ" };
    await send("add", { turn: async () => ({ success: true, data: view({ ops, applied: ["Added"], previews: { [nodeId]: { html: "<p>host</p>", css: "", props: hostProps } } }) }) });
    const node = sections().flatMap((s) => (findNode(s.componentTree ?? [], nodeId) ? [findNode(s.componentTree!, nodeId)!] : []))[0]!;
    expect(node.props).toEqual(hostProps);
  });

  it("keeps what the seller typed in the same section while the AI was working", async () => {
    const { store, send, sections, mention } = setup();
    // A code section with two texts, saved in the draft.
    const file = joinSectionFile({
      source: "<h2>{{ section.settings.title }}</h2><p>{{ section.settings.body }}</p>",
      css: "",
      schema: { name: "Story", settings: [{ type: "text", id: "title", label: "Title", default: "Old title" }, { type: "text", id: "body", label: "Body", default: "Old body" }] },
    });
    const add = normalise({ sections: sections() }, [{ op: "add_code_section", after: "end", file, name: "Story" }], { kind: "page" });
    const { newNodeId: nodeId, newSectionId: sectionId } = add[0] as { newNodeId: string; newSectionId: string };
    const target = { kind: "page" as const, sectionId };
    const change = (list: SectionInstance[], values: Record<string, string>) =>
      applySectionOps({ sections: list }, [{ op: "set_section_settings", sectionId, values }], { target, defaultLocale: "ar", allowCode: true }).content.sections;
    const { content } = applySectionOps({ sections: sections() }, add, { target: { kind: "page" }, defaultLocale: "ar", allowCode: true });
    store.getState().editPage(PAGE_ID, () => content);
    store.getState().select({ target: "page", sectionId });
    const props = (list: SectionInstance[]) => findNode(list.find((s) => s.id === sectionId)!.componentTree!, nodeId)!.props;

    const previewStore = createCodePreviewStore();
    const previewTarget = { locale: "ar" as const, pageId: PAGE_ID };
    const runner = createCodePreviewRunner({ preview: vi.fn(), store: previewStore });
    await send("change the title", {
      mention: mention(),
      preview: { runner, target: previewTarget },
      turn: async ({ section }) => {
        // The seller types in the body before the answer is back.
        store.getState().editPage(PAGE_ID, (page) => ({ ...page, sections: change(page.sections, { body: "Typed by the seller" }) }));
        const sent = [section as SectionInstance];
        const ops = normalise({ sections: sent }, [{ op: "set_section_settings", sectionId, values: { title: "AI title" } }], target);
        return { success: true, data: view({ ops, applied: ["Changed the title"], previews: { [nodeId]: { html: "<h2>AI title</h2><p>Old body</p>", css: "", props: props(change(sent, { title: "AI title" })) } } }) };
      },
    });

    expect(props(sections()).settings).toEqual(props(change(content.sections, { title: "AI title", body: "Typed by the seller" })).settings);
    // The canvas draws both changes itself: the host's picture has the old body.
    expect(previewStore.getState().entries[nodeId]).toBeUndefined();
  });

  it("ignores a stopped turn's late answer", async () => {
    const { chat, send, messages, sections } = setup();
    const before = structuredClone(sections());
    const ops = normalise({ sections: before }, [{ op: "remove_section", sectionId: "s-a" }], { kind: "page" });
    let answer!: (value: EditorResult<EditorAgentTurnView>) => void;
    const turn = () => new Promise<EditorResult<EditorAgentTurnView>>((resolve) => (answer = resolve));
    const sending = send("remove", { turn });
    expect(chat.store.getState().pending).toBe(true);
    chat.stop();
    expect(chat.store.getState().pending).toBe(false);
    answer({ success: true, data: view({ ops, applied: ["Removed the section"] }) });
    await sending;
    expect(sections()).toEqual(before);
    expect(messages().map((m) => m.role)).toEqual(["user", "notice"]);
    expect(messages().at(-1)).toMatchObject({ role: "notice", notice: "stopped" });
  });

  it("ignores a stopped stream: the transport is aborted and nothing is applied", async () => {
    const { chat, send, sections } = setup();
    const before = structuredClone(sections());
    const ops = normalise({ sections: before }, [{ op: "remove_section", sectionId: "s-a" }], { kind: "page" });
    let late!: () => void;
    let aborted = false;
    const transport: AiChatTransport<EditorAgentTurnView> = (_input, handlers, signal) =>
      new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => (aborted = true));
        late = () => {
          handlers.onResult(view({ ops, applied: ["Removed the section"] }));
          resolve();
        };
      });
    const sending = send("remove", { transport });
    chat.stop();
    late();
    await sending;
    expect(aborted).toBe(true);
    expect(sections()).toEqual(before);
  });

  it("shows an error from the host and a thrown call as generic", async () => {
    const { send, messages } = setup();
    await send("a", { turn: async () => ({ success: false, error: "aiNoCredits" }) });
    await send("b", { turn: async () => Promise.reject(new Error("network")) });
    const errors = messages().filter((m) => m.role === "error");
    expect(errors).toEqual([expect.objectContaining({ error: "aiNoCredits" }), expect.objectContaining({ error: "generic" })]);
  });

  it("keeps the host's skipped ops for the reply", async () => {
    const { send, messages } = setup();
    await send("x", { turn: async () => ({ success: true, data: view({ reply: "Can't", rejected: [{ index: 0, code: "bound_node" }] }) }) });
    const v = lastView(messages())!;
    expect(v.turn.rejected).toEqual([{ index: 0, code: "bound_node" }]);
    expect(v.outcome).toEqual({ applied: [], stale: false });
    expect(messages().at(-1)).not.toHaveProperty("undoMarker");
  });

  it("marks a reply stale when its ops no longer fit the draft", async () => {
    const { store, send, messages, sections } = setup();
    const ops = normalise({ sections: sections() }, [{ op: "remove_section", sectionId: "s-a" }], { kind: "page" });
    let answer!: (value: EditorResult<EditorAgentTurnView>) => void;
    const sending = send("x", { turn: () => new Promise((resolve) => (answer = resolve)) });
    // The seller removes it meanwhile.
    store.getState().editPage(PAGE_ID, (c) => ({ ...c, sections: c.sections.filter((s) => s.id !== "s-a") }));
    answer({ success: true, data: view({ ops, applied: ["Removed the section"], rejected: [] }) });
    await sending;
    expect(messages().at(-1)).toMatchObject({ role: "assistant", status: "done" });
    expect(messages().at(-1)).not.toHaveProperty("undoMarker");
    expect(lastView(messages())?.outcome).toEqual({ applied: [], stale: true });
  });
});

describe("opening the chat when the editor opens (F-146g)", () => {
  it("opens once per editor, never again after the seller folds it", () => {
    const { dock } = setup();
    expect(dock.ui.getState().open).toBe(false);
    expect(dock.openOnStart()).toBe(true);
    expect(dock.ui.getState().open).toBe(true);
    dock.setOpen(false);
    // The dock re-mounts as the selection changes: the start request is spent.
    expect(dock.openOnStart()).toBe(false);
    expect(dock.ui.getState().open).toBe(false);
  });
});

describe("photos to tap (F-142)", () => {
  const card = { part: "page" as const, pageId: PAGE_ID, places: [] };
  const slot = { kind: "node" as const, sectionId: "s-a", nodeId: "s-a-root" };
  const host = { upload: async () => "x", place: async () => ({ success: true as const, data: { src: "https://x.co/new.jpg", alt: "" } }) };

  it("puts the photo in the draft as one undo step", async () => {
    const { store, sections } = setup();
    const before = structuredClone(sections());
    expect(await placeAgentPhoto(store, host, card, slot, { kind: "stock", id: "1" }, null)).toEqual({ ok: true });
    expect(JSON.stringify(sections()[0])).toContain("https://x.co/new.jpg");
    store.getState().undo();
    expect(sections()).toEqual(before);
  });

  it("a section deleted since says so, and nothing changes", async () => {
    const { store, sections } = setup();
    const before = structuredClone(sections());
    expect(await placeAgentPhoto(store, host, card, { ...slot, sectionId: "s-gone" }, { kind: "stock", id: "1" }, null)).toEqual({ ok: false, error: "gone" });
    expect(await placeAgentPhoto(store, host, { ...card, pageId: null }, slot, { kind: "stock", id: "1" }, null)).toEqual({ ok: false, error: "gone" });
    expect(sections()).toEqual(before);
  });

  it("a photo request with nothing selected goes to the section it names", () => {
    const { store } = setup();
    const target = (message: string) => buildAgentTurnInput(store, { message, history: [], uiLocale: "ar", mention: null })!.input.target;
    expect(target("change the Hero s-b photo")).toEqual({ kind: "page", sectionId: "s-b" });
    expect(target("change the photo")).toEqual({ kind: "page" });
    expect(target("move Hero s-b up")).toEqual({ kind: "page" });
  });
});
