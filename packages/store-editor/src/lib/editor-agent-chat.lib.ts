/**
 * The Drag & Drop editor's AI sidebar (ROADMAP F-83c, F-101g/j, F-142x) on the
 * shared `<AiChat>`: one chat per editor mount, kept in memory only. A turn
 * sends the targeted section as it is in the seller's unsaved draft; the
 * answer's ops (already validated and normalised by the host) are applied with
 * `applySectionOps` to the current draft as one undo step, and the code
 * previews the host rendered go straight to the canvas's preview store. The
 * editor writes nothing else; autosave saves the draft as for any other edit.
 *
 * The turn streams through the host's `agent.transport` (the SSE route) when
 * it has one, else through `agent.turn` (the server action, no streaming).
 */
import { createStore } from "zustand/vanilla";
import type { ComponentNode, SectionInstance, SiteLocale } from "@workspace/store-sections";
import { applySectionOps, type AgentTarget, type AppliedOp } from "@workspace/store-sections/agent";
import { chromeFromFile, chromeRedrawn, withOwnDesign } from "@workspace/store-sections/config";
import { findNode, updateNode } from "@workspace/store-sections/render";
import type { EditorAdapter, EditorAgentTurnExtra, EditorAgentTurnInput, EditorAgentTurnView } from "../adapter.types";
import { createAiChatStore } from "../ai-chat/ai-chat.store";
import type { AiChatConfig, AiChatHistoryEntry, AiChatStore, AiChatTransport } from "../ai-chat/ai-chat.types";
import type { EditorStore } from "../state/editor.store";
import { codePreviewInput, type CodePreviewRunner, type CodePreviewTarget } from "../code/code-preview.lib";
import { photoSectionOf, type AgentPhotoSlot } from "@workspace/store-sections/agent-photos";
import { agentOutline, type AgentMention } from "./editor-agent.lib";
import { announceStoreData, draftHasPhotoSlot, drawsCategories, photoTarget, placeAiPhotoChoice, type AiPhotoCard, type AiPhotoChoice, type AiPhotoError, type AiPhotoHost } from "./ai-photos.lib";
import { getInstance } from "./editor-selection.lib";

/** The canvas's code preview engine (from `useCodePreview`), when the host previews code. */
export type AgentPreviewSink = { runner: CodePreviewRunner; target: CodePreviewTarget } | null;

/** Where a turn's ops go: the page (or one of its sections), or the shared header or footer. */
export type AgentTurnRequest = { pageId: string; target: AgentTarget; contentLocale: SiteLocale };
type Request = AgentTurnRequest;

/** What `applyAgentTurn` reads of a turn's answer. */
export type AgentTurnOps = Pick<EditorAgentTurnView, "ops" | "applied" | "previews">;

export type AgentHost = NonNullable<EditorAdapter["agent"]>;

/** What the sidebar shows when a turn is sent (set by the dock on each render). */
export type AgentDockContext = {
  agent: AgentHost;
  uiLocale: SiteLocale;
  /** The section the chip names; null targets the page. */
  mention: AgentMention | null;
  preview: AgentPreviewSink;
};

/**
 * One finished turn as the chat keeps it: the host's answer, where it went,
 * and what applying it did (`outcome`, written once by `onResult`).
 */
export type AgentSidebarView = {
  turn: EditorAgentTurnView;
  request: AgentTurnRequest;
  outcome?: { applied: string[]; stale: boolean };
};

/** The sidebar's own UI state besides the chat. */
export type AgentDockState = {
  open: boolean;
  /** The mention key the seller removed. */
  dismissed: string | null;
};

/** Builds the turn's input from the draft as it is now (unsaved edits included); null without a page. */
export function buildAgentTurnInput(
  editor: EditorStore,
  turn: { message: string; history: AiChatHistoryEntry[]; uiLocale: SiteLocale; mention: AgentMention | null },
): { input: EditorAgentTurnInput; request: Request } | null {
  const s = editor.getState();
  const page = s.pages.find((p) => p.id === s.activePageId) ?? s.pages[0];
  if (!page) return null;
  // "Change the categories' photos" with nothing selected: the section it names, since a page turn sends no section to change.
  const named = turn.mention ? null : photoSectionOf(turn.message, page.content.sections);
  const ref = turn.mention?.ref ?? (named ? { target: "page" as const, sectionId: named } : null);
  const instance = ref ? getInstance({ content: page.content, header: s.header, footer: s.footer }, ref) : null;
  const target: AgentTarget =
    ref && instance ? (ref.target === "page" ? { kind: "page", sectionId: ref.sectionId } : { kind: ref.target }) : { kind: "page" };
  return {
    request: { pageId: page.id, target, contentLocale: s.locale },
    input: {
      message: turn.message,
      uiLocale: turn.uiLocale,
      contentLocale: s.locale,
      pageId: page.id,
      target,
      // A section target sends that section; the page target sends none.
      ...(instance && { section: instance }),
      outline: agentOutline(page.content, turn.uiLocale),
      history: turn.history,
    },
  };
}

/** Puts a photo chosen on a reply's photo card in its place: one undo step, or the category's own photo. */
export function placeAgentPhoto(
  editor: EditorStore,
  host: AiPhotoHost,
  card: AiPhotoCard,
  slot: AgentPhotoSlot,
  choice: AiPhotoChoice,
  preview: AgentPreviewSink,
): Promise<{ ok: true } | { ok: false; error: AiPhotoError }> {
  return placeAiPhotoChoice(slot, choice, {
    host,
    exists: (s) => draftHasPhotoSlot(editor, card, s),
    apply: (op) => {
      const s = editor.getState();
      return !applyAgentTurn(editor, { pageId: card.pageId ?? s.activePageId, target: photoTarget(card, slot), contentLocale: s.locale }, { ops: [op], applied: [], previews: {} }, preview).stale;
    },
    refreshCategories: () => {
      preview?.runner.redraw(drawsCategories);
      announceStoreData();
    },
  });
}

/** The host's server action as a (non-streaming) transport: one result or one error. */
export function agentTurnTransport(turn: AgentHost["turn"]): AiChatTransport<EditorAgentTurnView> {
  return async ({ message, history, extra }, handlers) => {
    let result: Awaited<ReturnType<AgentHost["turn"]>>;
    try {
      result = await turn({ ...(extra as EditorAgentTurnExtra), message, history });
    } catch {
      return handlers.onError("generic");
    }
    if (result.success) handlers.onResult(result.data);
    else handlers.onError(result.error);
  };
}

/**
 * The sidebar's `<AiChat>` config: the transport sends today's input (built
 * from the draft when the turn starts) and keeps where it went; `onResult`
 * applies it with `applyAgentTurn` as one undo step; Undo is shown while that
 * step is still the editor's newest.
 */
export function agentChatConfig(editor: EditorStore, context: () => AgentDockContext | null): AiChatConfig<AgentSidebarView> {
  // The canvas preview of the turn being applied (read when it was sent).
  const sinks = new WeakMap<AgentSidebarView, AgentPreviewSink>();
  return {
    transport: async (input, handlers, signal) => {
      const ctx = context();
      if (!ctx) return handlers.onError("generic");
      const built = buildAgentTurnInput(editor, { message: input.message, history: input.history, uiLocale: ctx.uiLocale, mention: ctx.mention });
      if (!built) return handlers.onError("notFound");
      const { message, history, ...extra } = built.input;
      // "Try with the stronger AI" (F-142i): the resent turn asks for it; the server decides and prices it.
      if ((input.extra as { escalate?: unknown } | undefined)?.escalate === true) extra.escalate = true;
      const transport = ctx.agent.transport ?? agentTurnTransport(ctx.agent.turn);
      const preview = ctx.preview;
      await transport(
        { message, history, extra: extra satisfies EditorAgentTurnExtra },
        {
          onStep: handlers.onStep,
          onDelta: handlers.onDelta,
          onError: handlers.onError,
          onResult: (turn) => {
            const view: AgentSidebarView = { turn, request: built.request };
            sinks.set(view, preview);
            handlers.onResult(view);
          },
        },
        signal,
      );
    },
    onResult: (view) => {
      const outcome = applyAgentTurn(editor, view.request, view.turn, sinks.get(view) ?? null);
      view.outcome = { applied: outcome.applied, stale: outcome.stale };
      return { text: view.turn.reply, creditsUsed: view.turn.creditsUsed, undoMarker: outcome.undoMarker, messageId: view.turn.messageId };
    },
    canUndo: (marker) => marker !== null && editor.getState().past.at(-1) === marker,
    undo: (marker) => {
      if (marker !== null && editor.getState().past.at(-1) === marker) editor.getState().undo();
    },
  };
}

export function createAgentChat(editor: EditorStore) {
  let context: AgentDockContext | null = null;
  const chat: AiChatStore<AgentSidebarView> = createAiChatStore(agentChatConfig(editor, () => context));
  const ui = createStore<AgentDockState>()(() => ({ open: false, dismissed: null }));
  let started = false;
  return {
    chat,
    ui,
    /** What the next turn reads (the dock sets it on each render). */
    setContext(next: AgentDockContext | null) {
      context = next;
    },
    setOpen: (open: boolean) => ui.setState({ open }),
    dismiss: (key: string | null) => ui.setState({ dismissed: key }),
    /**
     * Opens the chat when the editor opens with it asked for (the host's
     * `agent.openOnStart`, F-146g): once per editor, so a seller who folds it
     * keeps it folded as the dock re-mounts. True when it opened it now.
     */
    openOnStart(): boolean {
      if (started) return false;
      started = true;
      ui.setState({ open: true });
      return true;
    },
  };
}

export type AgentChat = ReturnType<typeof createAgentChat>;

const chats = new WeakMap<EditorStore, AgentChat>();

/** The chat of this editor mount (it survives the sidebar re-mounting as the selection changes). */
export function agentChatOf(editor: EditorStore): AgentChat {
  let chat = chats.get(editor);
  if (!chat) {
    chat = createAgentChat(editor);
    chats.set(editor, chat);
  }
  return chat;
}

/**
 * The new code elements' props as the host normalised them (what the Code tab
 * stores too). An element that was already there keeps the ops' own result:
 * the host worked on the copy sent with the message, without what the seller
 * typed while waiting.
 */
function withPreviewProps(before: readonly SectionInstance[], sections: SectionInstance[], applied: readonly AppliedOp[], previews: EditorAgentTurnView["previews"]): SectionInstance[] {
  let next = sections;
  for (const { sectionId, codeNodeId } of applied) {
    const preview = codeNodeId ? previews[codeNodeId] : undefined;
    if (!codeNodeId || !preview || before.some((section) => findNode(section.componentTree ?? [], codeNodeId))) continue;
    next = next.map((section) => {
      if (section.id !== sectionId) return section;
      const node = findNode(section.componentTree ?? [], codeNodeId);
      if (!node || JSON.stringify(node.props) === JSON.stringify(preview.props)) return section;
      return { ...section, componentTree: updateNode(section.componentTree ?? [], codeNodeId, (n: ComponentNode) => ({ ...n, props: { ...preview.props } })) };
    });
  }
  return next;
}

/**
 * Applies a turn's ops to the current draft of its target as one undo step,
 * selects the first section it touched and seeds the canvas previews.
 */
export function applyAgentTurn(
  editor: EditorStore,
  request: Request,
  view: AgentTurnOps,
  preview: AgentPreviewSink,
): { applied: string[]; undoMarker: object | null; stale: boolean } {
  if (!view.ops.length) return { applied: [], undoMarker: null, stale: false };
  const s = editor.getState();
  const opts = { target: request.target, defaultLocale: s.defaultLocale, allowCode: true };
  const chrome = request.target.kind === "page" ? null : request.target.kind;

  let before: SectionInstance[];
  if (chrome) {
    const instance = s[chrome];
    if (!instance) return { applied: [], undoMarker: null, stale: true };
    before = [instance];
  } else {
    const page = s.pages.find((p) => p.id === request.pageId);
    if (!page) return { applied: [], undoMarker: null, stale: true };
    before = page.content.sections;
  }
  const result = applySectionOps({ sections: before }, view.ops, opts);
  if (!result.applied.length) return { applied: [], undoMarker: null, stale: true };
  const sections = withPreviewProps(before, result.content.sections, result.applied, view.previews);

  if (chrome) {
    const next = sections[0] ?? null;
    // A new look can't show through the theme's file: the redrawn design takes its place.
    s.editChrome(chrome, next && chromeFromFile(chrome, before[0]!, s.chromeFiles) && chromeRedrawn(before[0]!, next) ? withOwnDesign(next) : next);
  }
  if (!chrome) s.editPage(request.pageId, (content) => ({ ...content, sections }));
  const after = editor.getState();
  const undoMarker = (after.past.at(-1) as object | undefined) ?? null;

  // Show the first section the turn touched (the canvas scrolls to a new selection).
  const first = result.applied[0]!.sectionId;
  const onCanvas = chrome !== null || after.activePageId === request.pageId;
  if (onCanvas && sections.some((x) => x.id === first)) after.select(chrome ? { target: chrome } : { target: "page", sectionId: first });

  // The host's previews, rendered for the language and page the canvas shows now.
  if (preview && onCanvas && preview.target.locale === request.contentLocale && !preview.target.productId) {
    for (const { codeNodeId, sectionId } of result.applied) {
      const rendered = codeNodeId ? view.previews[codeNodeId] : undefined;
      const node = codeNodeId ? findNode(sections.find((x) => x.id === sectionId)?.componentTree ?? [], codeNodeId) : null;
      if (!rendered || !node || (!rendered.html && !rendered.tree)) continue;
      // Drawn without what the seller typed meanwhile: the canvas asks for its own.
      if (JSON.stringify(node.props) !== JSON.stringify(rendered.props)) continue;
      preview.runner.seed(codePreviewInput(node, preview.target), rendered);
    }
  }

  const applied = result.applied.map((a) => view.applied[a.index]).filter((line): line is string => Boolean(line));
  return { applied, undoMarker, stale: false };
}
