import { createStore } from "zustand/vanilla";
import { cleanPhotoCard } from "@workspace/store-editor/lib/ai-photos.lib";
import { createAiChatStore, type AiChatConfig, type AiChatMessage, type AiChatStore, type AiStreamHandlers } from "@workspace/store-editor/ai-chat";
import {
  AI_BUILDER_HREF,
  OUT_OF_REACH_KEYS,
  EDIT_AI_FILE_TYPES,
  EDIT_AI_IMAGE_TYPES,
  EDIT_WITH_AI_LIMITS,
  editWithAiTargetSchema,
  type EditAiFileExt,
  type EditWithAiAttachment,
  type EditWithAiCard,
  type EditWithAiConfirmView,
  type EditWithAiError,
  type EditWithAiInput,
  type EditWithAiLink,
  type EditWithAiProposal,
  type EditWithAiResult,
  type EditWithAiTargetInput,
  type EditWithAiTurnView,
  type EditWithAiUpload,
  type EditWithAiUploadsInput,
} from "./server/edit-with-ai.dto";

/**
 * The "Edit with AI" chat (owner request 2026-11-26) on the shared streaming
 * `<AiChat>` (ROADMAP F-142x): `<AiChat>` keeps the messages, the draft, the
 * turn in flight, Stop and Undo; this file adds what is the page's own: the
 * composer's photos and files (uploaded at once to server-signed paths), the
 * turn's body, applying a site turn's ops, and the confirm cards. The server
 * actions, the stream, the browser upload and the editor are injected, so
 * every flow is unit-tested with fakes. The chat (the last 50 messages and
 * the draft) is kept in this browser per account and store for 30 days
 * (`createChatStorage`), so closing the tab or a visit to the from-file
 * import and back restores it.
 *
 * A turn: Send waits for uploads still running, the editor's pending edits
 * are saved (the server reads the saved drafts), then the turn streams over
 * the SSE route. The answer's ops are applied to the editor's drafts as one
 * undo step, whose marker is kept in memory only: after a reload the change
 * stays, and Undo is simply not offered.
 */

/**
 * Confirmed changes the open editor holds a copy of, so it must reload: `design` (the theme drafts), `pages`
 * (the pages list, page SEO, and the header menu, which bumps the chrome version) and `brand` (logo, favicon,
 * banners shown in the canvas). The editor's `refreshData` reloads only its catalog (products, categories), so
 * without a reload the next editor save would hit `version_conflict` or write stale page settings back.
 */
export const EDITOR_RELOAD_SKILLS: ReadonlySet<string> = new Set(["design", "pages", "brand"]);

/**
 * After a confirmed store change. Products, settings or shipping: the canvas reloads its store data. A skill in
 * `EDITOR_RELOAD_SKILLS`: the editor saves its pending edits, then the page reloads (the chat is kept in
 * sessionStorage), as after "Fill missing translations". If the save fails nothing reloads, so no edit is lost.
 */
export async function afterStoreChange(
  editor: { flush: () => Promise<boolean>; refreshData: () => void } | null,
  skill: string,
  reload: () => void,
): Promise<void> {
  if (!editor) return;
  if (!EDITOR_RELOAD_SKILLS.has(skill)) return editor.refreshData();
  if (await editor.flush().catch(() => false)) reload();
}

/** The tab's own copy (sessionStorage): the only one when the page doesn't say who is signed in. */
export const chatStorageKey = (storeId: string) => `tallaby:edit-with-ai:${storeId}`;
/** The browser's copy (localStorage), per signed-in account and store: two people on one browser never see each other's chat. */
export const accountChatKey = (accountId: string, storeId: string) => `tallaby:edit-with-ai:${accountId}:${storeId}`;

export const CHAT_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

type RawStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Where the chat is kept: the browser's localStorage for 30 days after its
 * last change, under a key with the account and the store. The current tab's
 * older sessionStorage copy moves there once. Nothing here throws: a full or
 * blocked storage means the chat just isn't kept. Same text, no write (the
 * chat store saves on every streamed word).
 */
export function createChatStorage({
  local,
  session,
  accountId,
  storeId,
  now = Date.now,
}: {
  local: RawStorage | null;
  session: RawStorage | null;
  accountId?: string;
  storeId: string;
  now?: () => number;
}): Pick<Storage, "getItem" | "setItem"> {
  const tabKey = chatStorageKey(storeId);
  const key = accountId ? accountChatKey(accountId, storeId) : null;
  const attempt = <T>(run: () => T): T | null => {
    try {
      return run();
    } catch {
      return null;
    }
  };
  let last: string | null = null;
  const write = (value: string): boolean => {
    if (!key || !local) return attempt(() => (session?.setItem(tabKey, value), true)) === true;
    return attempt(() => (local.setItem(key, JSON.stringify({ savedAt: now(), chat: value })), true)) === true;
  };
  const read = (): string | null => {
    if (!key || !local) return attempt(() => session?.getItem(tabKey) ?? null);
    const raw = attempt(() => local.getItem(key));
    const kept = raw ? attempt(() => JSON.parse(raw) as unknown) : null;
    if (isRecord(kept) && typeof kept.chat === "string" && typeof kept.savedAt === "number" && kept.savedAt <= now() + 60_000 && now() - kept.savedAt < CHAT_KEEP_MS) return kept.chat;
    if (raw) attempt(() => local.removeItem(key));
    const fromTab = attempt(() => session?.getItem(tabKey) ?? null);
    if (fromTab && write(fromTab)) attempt(() => session?.removeItem(tabKey));
    return fromTab;
  };
  return {
    getItem: () => (last = read()),
    setItem: (_key, value) => {
      if (value === last) return;
      if (write(value)) last = value;
    },
  };
}

export type AttachmentError = "type" | "size" | "tooMany" | "upload" | "uploadUnavailable";

/** A chip in the composer. `previewUrl` is a local object URL (never stored). */
export type PendingAttachment = {
  id: string;
  kind: "image" | "file";
  name: string;
  status: "uploading" | "ready" | "error";
  error?: AttachmentError;
  /** The server-signed path, once uploaded. */
  path?: string;
  /** Photos: the public media URL the server returned. */
  url?: string;
  previewUrl?: string;
};

export type SentAttachment = { kind: "image" | "file"; name: string; url?: string };

export type ProposalView = EditWithAiProposal & {
  status: "pending" | "confirming" | "cancelling" | "done" | "cancelled" | "failed";
  error?: EditWithAiError;
  /** create_product's new product (its id and status), when the result has one. */
  product?: { id: string; live: boolean };
  creditsUsed?: number;
};

/** What a site turn's answer changed on the canvas. */
export type SiteChangesView = {
  /** One line per op applied to the drafts. */
  lines: string[];
  /** The drafts changed while the AI worked, so nothing was applied. */
  stale?: boolean;
  /** The page it changed, and the one place on it (null: several); the next turn's "it" and "See the change" (F-153). */
  pageId?: string;
  changed?: EditWithAiTargetInput | null;
};

/** The turn's context, read from the editor when the seller sends. */
export type TurnContext = {
  /** The page active in the editor. */
  pageId?: string;
  /** The section selected on the canvas, when there is one. */
  target?: EditWithAiTargetInput;
  /** Where the last change went, for "make it bigger"; only on its own page, while it still exists and nothing is selected. */
  lastTarget?: EditWithAiTargetInput;
  /** The language the canvas shows. */
  contentLocale?: "ar" | "en";
};

export type SiteTurnChanges = NonNullable<EditWithAiTurnView["siteChanges"]>;
export type AppliedSiteTurn = { applied: string[]; undoMarker: object | null; stale: boolean };

/**
 * One finished reply as the chat keeps (and stores) it: what it changed, its
 * cards and links. Never the ops or previews themselves.
 */
export type EditWithAiView = {
  siteChanges: SiteChangesView | null;
  proposals: ProposalView[];
  cards: EditWithAiCard[];
  /** How many ops or proposals were refused. */
  rejected: number;
  /** Dashboard pages that do what the chat couldn't. */
  links: EditWithAiLink[];
  /** "Try with the stronger AI" offered for a refused code change, at this price in points (F-142i). */
  escalate?: { points: number };
};

/** What the seller's message keeps of its turn (`<AiChat>`'s user extra): the photos and files sent with it. */
export type SentExtra = { attachments: SentAttachment[] };

/** The turn's extra, built by `beforeTurn` and sent to the transport. */
type TurnExtra = { context: TurnContext; attachments: EditWithAiAttachment[]; sent: SentAttachment[]; escalate?: true };

export type EditWithAiMessage = AiChatMessage<EditWithAiView>;

/** The composer's attachments, beside `<AiChat>`'s draft. */
export type ComposerState = {
  attachments: PendingAttachment[];
  /** A sent turn waits for photos or files still uploading. */
  waitingUploads: boolean;
};

export type ChatActions = {
  uploads: (input: EditWithAiUploadsInput) => Promise<EditWithAiResult<EditWithAiUpload[]>>;
  confirm: (actionId: string) => Promise<EditWithAiResult<EditWithAiConfirmView>>;
  cancel: (actionId: string) => Promise<EditWithAiResult<null>>;
};

/** Streams one turn (the SSE route `chat`): today's `EditWithAiInput`, the action's view as `result`. */
export type EditWithAiStream = (body: EditWithAiInput, handlers: AiStreamHandlers<EditWithAiTurnView>, signal: AbortSignal) => Promise<void>;

export type ChatDeps = {
  uiLocale: "ar" | "en";
  stream: EditWithAiStream;
  actions: ChatActions;
  /** Puts the file at the signed path (`uploadToSignedUrl`). Throws on failure. */
  uploadFile: (upload: EditWithAiUpload, file: File) => Promise<void>;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  storageKey?: string;
  /** The page and section the editor shows, read when the seller sends. */
  context: () => TurnContext;
  /** Whether a place an earlier turn changed is still in that page's drafts; without it no `lastTarget` is sent. */
  hasTarget?: (pageId: string, target: EditWithAiTargetInput) => boolean;
  /** Saves the editor's pending edits before a turn; false stops the turn (`draftChanged`). */
  flush: () => Promise<boolean>;
  /** Applies a site turn's ops to the editor's drafts as one undo step. */
  applySiteTurn: (changes: SiteTurnChanges) => AppliedSiteTurn;
  /** Whether a turn's undo step is still the editor's newest. */
  canUndo: (marker: object) => boolean;
  undo: (marker: object) => void;
  /** An older turn's step the editor still has: undo everything down to it. */
  canGoBack?: (marker: object) => boolean;
  goBack?: (marker: object) => void;
  /** A confirmed store change ran; `skill` says what kind (products, settings, shipping, design). */
  onStoreChanged?: (tool: string, skill: string) => void;
  /** The seller's AI credits after a turn or a confirmed card. */
  onCredits?: (remaining: number) => void;
  objectUrl?: { create: (file: File) => string; revoke: (url: string) => void };
  makeId?: () => string;
};

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

export function fileExtOf(name: string): EditAiFileExt | null {
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name.trim())?.[1]?.toLowerCase();
  return ext === "csv" || ext === "xlsx" || ext === "xls" || ext === "pdf" ? ext : null;
}

/** What a picked file is, or why it can't be sent (the server checks again, from the bytes). */
export function classifyFile(file: { name: string; type: string; size: number }): { kind: "image" | "file" } | { error: AttachmentError; kind: "image" | "file" } {
  if ((EDIT_AI_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return file.size > EDIT_WITH_AI_LIMITS.imageBytes ? { error: "size", kind: "image" } : { kind: "image" };
  }
  const ext = fileExtOf(file.name);
  if (!ext || !(EDIT_AI_FILE_TYPES[ext] as readonly string[]).includes(file.type)) return { error: "type", kind: "file" };
  return file.size > EDIT_WITH_AI_LIMITS.fileBytes ? { error: "size", kind: "file" } : { kind: "file" };
}

/**
 * The files of a paste into the message box, or none when it carries text:
 * Excel and Word put a picture of the cells or paragraph beside the text, and
 * there the text is what the seller pasted.
 */
export function pastedFiles(data: Pick<DataTransfer, "getData" | "files"> | null): File[] {
  if (!data || data.getData("text/plain").trim()) return [];
  return Array.from(data.files ?? []);
}

/** Errors that can pass: the chat offers "Try again" for these only (never for credits, limits or a read-only store). */
const RETRY_ERRORS = new Set<string>(["aiFailed", "generic", "rateLimited", "draftChanged"] satisfies EditWithAiError[]);
export const canRetryError = (error: string) => RETRY_ERRORS.has(error);

/** The newest applied site change of the chat, when it went to one place; none after a products or settings card ("it" is then that). */
export function lastChangeOf(messages: readonly AiChatMessage<EditWithAiView>[]): { pageId: string; target: EditWithAiTargetInput } | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i]!;
    if (m.role !== "assistant" || m.status !== "done") continue;
    if (m.view?.proposals.length || m.view?.cards.some((c) => c.kind !== "pick_photos")) return null;
    const site = m.view?.siteChanges;
    if (!site?.lines.length) continue;
    return site.changed && site.pageId ? { pageId: site.pageId, target: site.changed } : null;
  }
  return null;
}

const PRODUCT_TOOLS = new Set(["create_product"]);

/** The product a confirmed create_product made, read defensively from its result. */
export function productOfResult(tool: string, result: unknown): { id: string; live: boolean } | undefined {
  if (!PRODUCT_TOOLS.has(tool) || !result || typeof result !== "object") return undefined;
  const { productId, status } = result as { productId?: unknown; status?: unknown };
  return typeof productId === "string" && productId ? { id: productId, live: status === "active" } : undefined;
}

/** Confirm errors after which the card can't be tried again. */
const FINAL_CONFIRM_ERRORS = new Set<EditWithAiError>(["actionExpired", "actionFailed", "notFound", "invalidInput"]);

const isRecord = (value: unknown): value is Record<string, unknown> => value != null && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** A path inside the dashboard (never another site); `query` also allows an encoded query string (import cards). */
const isDashboardPath = (href: unknown, query = false): href is string =>
  typeof href === "string" && (query ? /^\/(?!\/)[A-Za-z0-9/_-]{1,200}(\?[A-Za-z0-9%=&._~!*'()-]{1,800})?$/ : /^\/(?!\/)[A-Za-z0-9/_-]{1,200}$/).test(href);

/** Links to dashboard pages: a known key and a path inside the dashboard (never another site). */
export function cleanLinks(value: unknown): EditWithAiLink[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is EditWithAiLink => isRecord(item) && (OUT_OF_REACH_KEYS as readonly unknown[]).includes(item.key) && isDashboardPath(item.href))
    .slice(0, 2);
}

/** Small whole numbers only (batch counts, credits). */
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 1000;

/**
 * A code card read back defensively (a stored chat is untrusted data): each
 * kind with exactly its fields, and every link a dashboard path; the builder
 * card only ever opens the AI Store Builder.
 */
export function cleanCard(value: unknown): EditWithAiCard | null {
  if (!isRecord(value)) return null;
  if (value.kind === "translate_site") {
    return isCount(value.batches) && value.batches > 0 && isCount(value.credits) ? { kind: "translate_site", batches: value.batches, credits: value.credits } : null;
  }
  if (value.kind === "open_builder") return value.href === AI_BUILDER_HREF ? { kind: "open_builder", href: AI_BUILDER_HREF } : null;
  if (value.kind === "pick_photos") {
    const photos = cleanPhotoCard(value.photos);
    return photos ? { kind: "pick_photos", photos } : null;
  }
  // Import cards stored before cards had kinds have none.
  if (value.kind !== undefined && value.kind !== "import_products") return null;
  return isDashboardPath(value.href, true) && typeof value.fileName === "string" && typeof value.fileRef === "string"
    ? { kind: "import_products", fileRef: value.fileRef, fileName: value.fileName, href: value.href }
    : null;
}

const PAGE_ID_RE = /^[0-9a-f-]{36}$/i;

const PROPOSAL_STATUSES = new Set<ProposalView["status"]>(["pending", "confirming", "cancelling", "done", "cancelled", "failed"]);

/**
 * A reply's view read back defensively (a stored chat is untrusted data).
 * Work in flight comes back idle: a card that was confirming is pending again.
 */
export function normalizeView(value: unknown): EditWithAiView {
  const view = isRecord(value) ? value : {};
  const proposals = (Array.isArray(view.proposals) ? view.proposals : [])
    .filter((p): p is ProposalView => isRecord(p) && typeof p.actionId === "string" && isRecord(p.card) && Array.isArray((p.card as Record<string, unknown>).lines))
    .map((p) => (!PROPOSAL_STATUSES.has(p.status) || p.status === "confirming" || p.status === "cancelling" ? { ...p, status: "pending" as const } : p));
  const cards = (Array.isArray(view.cards) ? view.cards : []).flatMap((c) => {
    const card = cleanCard(c);
    return card ? [card] : [];
  });
  const site = view.siteChanges;
  const changed = isRecord(site) ? editWithAiTargetSchema.safeParse(site.changed) : null;
  const pageId = isRecord(site) && typeof site.pageId === "string" && PAGE_ID_RE.test(site.pageId) ? site.pageId : null;
  return {
    siteChanges:
      isRecord(site) && Array.isArray(site.lines)
        ? { lines: strings(site.lines), ...(site.stale === true && { stale: true }), ...(pageId && { pageId, changed: changed?.success ? changed.data : null }) }
        : null,
    proposals,
    cards,
    rejected: typeof view.rejected === "number" && view.rejected > 0 ? Math.floor(view.rejected) : 0,
    links: cleanLinks(view.links),
  };
}

/** The photos and files a seller's message kept, read back defensively (at most the composer's limit). */
export function sentAttachmentsOf(extra: unknown): SentAttachment[] {
  const list = isRecord(extra) && Array.isArray(extra.attachments) ? extra.attachments : [];
  return list
    .flatMap((a): SentAttachment[] =>
      isRecord(a) && (a.kind === "image" || a.kind === "file") && typeof a.name === "string"
        ? [{ kind: a.kind, name: a.name.slice(0, 200), ...(typeof a.url === "string" && /^https?:\/\//.test(a.url) && { url: a.url }) }]
        : [],
    )
    .slice(0, EDIT_WITH_AI_LIMITS.attachments);
}

/**
 * Reads a chat stored before `<AiChat>` (its replies had no status and kept
 * their cards beside the text) into today's shape; anything else as it is.
 * `<AiChat>` then drops what is still malformed.
 */
export function migrateStoredChat(raw: string | null): string | null {
  if (!raw) return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.messages)) return raw;
    const messages = parsed.messages.map((m: unknown) => {
      if (!isRecord(m) || typeof m.id !== "string") return m;
      if (m.role === "user" && Array.isArray(m.attachments)) {
        const attachments = sentAttachmentsOf(m);
        return { id: m.id, role: "user", text: m.text, ...(attachments.length > 0 && { extra: { attachments } }) };
      }
      if (m.role !== "assistant" || "status" in m) return m;
      return {
        id: m.id,
        role: "assistant",
        text: typeof m.text === "string" ? m.text : "",
        status: "done",
        step: null,
        view: normalizeView(m),
        ...(typeof m.creditsUsed === "number" && { creditsUsed: m.creditsUsed }),
        suggestions: strings(m.suggestions),
      };
    });
    return JSON.stringify({ ...parsed, messages });
  } catch {
    return raw;
  }
}

// ---------------------------------------------------------------------------
// The controller
// ---------------------------------------------------------------------------

export type EditWithAiChat = ReturnType<typeof createEditWithAiChat>;

export function createEditWithAiChat(deps: ChatDeps) {
  const makeId = deps.makeId ?? (() => Math.random().toString(36).slice(2, 12));
  const composer = createStore<ComposerState>()(() => ({ attachments: [], waitingUploads: false }));
  const files = new Map<string, File>();
  /** The answer behind each reply's view while it is applied (the view keeps only what it shows). */
  const turns = new WeakMap<EditWithAiView, EditWithAiTurnView>();

  /** Whether one of the turn's own chips still uploads (photos added for the next message don't hold it). */
  const uploading = (ids: ReadonlySet<string>) => composer.getState().attachments.some((a) => a.status === "uploading" && ids.has(a.id));
  const updateAttachment = (id: string, patch: Partial<PendingAttachment>) =>
    composer.setState((s) => ({ attachments: s.attachments.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
  const hasAttachment = (id: string) => composer.getState().attachments.some((a) => a.id === id);
  const revoke = (ids?: ReadonlySet<string>) => {
    for (const a of composer.getState().attachments) if (a.previewUrl && (!ids || ids.has(a.id))) deps.objectUrl?.revoke(a.previewUrl);
  };

  const storage = deps.storage
    ? {
        getItem: (key: string) => migrateStoredChat(deps.storage!.getItem(key)),
        setItem: (key: string, value: string) => deps.storage!.setItem(key, value),
      }
    : null;

  /** Resolves when no upload runs any more, or when the turn was stopped meanwhile. */
  const uploadsDone = (ids: ReadonlySet<string>) =>
    new Promise<void>((resolve) => {
      if (!uploading(ids)) return resolve();
      composer.setState({ waitingUploads: true });
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        offComposer();
        offChat();
        composer.setState({ waitingUploads: false });
        resolve();
      };
      const offComposer = composer.subscribe(() => {
        if (!uploading(ids)) done();
      });
      const offChat = chat.store.subscribe((s) => {
        if (!s.pending) done();
      });
    });

  /** "Make it bigger" after a change: with nothing selected, the turn says where the last change on this page went. */
  const withLastTarget = (context: TurnContext): TurnContext => {
    const last = context.target || !context.pageId ? null : lastChangeOf(chat.store.getState().messages);
    return last && last.pageId === context.pageId && deps.hasTarget?.(last.pageId, last.target) ? { ...context, lastTarget: last.target } : context;
  };

  const config: AiChatConfig<EditWithAiView> = {
    historyTurns: EDIT_WITH_AI_LIMITS.history,
    maxMessage: EDIT_WITH_AI_LIMITS.message,
    makeId,
    ...(deps.storageKey && { persistKey: deps.storageKey, storage }),
    /**
     * The context is read when Send is pressed; then uploads finish and the
     * editor saves (the server edits the SAVED drafts). Only then the ready
     * chips leave the composer: they go with the turn and show in the
     * seller's message (a stopped wait or a failed save keeps them).
     */
    beforeTurn: async (turn) => {
      const given = (turn?.extra ?? null) as Partial<TurnExtra> | null;
      const escalate = given?.escalate === true;
      // A resent turn ("Try with the stronger AI", F-142i): the same page, selection and files as the turn it repeats.
      if (given?.context) {
        const saved = await deps.flush().catch(() => false);
        if (!saved) throw "draftChanged";
        if (!chat.store.getState().pending) return;
        const again: TurnExtra = { context: given.context, attachments: given.attachments ?? [], sent: given.sent ?? [], ...(escalate && { escalate: true as const }) };
        return { extra: again };
      }
      const context = withLastTarget(deps.context());
      // The chips on the message now are this turn's; one added while it runs is the next message's.
      const own = new Set(composer.getState().attachments.map((a) => a.id));
      await uploadsDone(own);
      if (!chat.store.getState().pending) return;
      const saved = await deps.flush().catch(() => false);
      if (!saved) throw "draftChanged";
      if (!chat.store.getState().pending) return;
      const ready = composer.getState().attachments.filter((a): a is PendingAttachment & { path: string } => own.has(a.id) && a.status === "ready" && !!a.path);
      const extra: TurnExtra = {
        context,
        attachments: ready.map((a) =>
          a.kind === "image" ? { kind: "image", path: a.path } : { kind: "file", path: a.path, name: a.name.slice(0, EDIT_WITH_AI_LIMITS.fileName) },
        ),
        sent: ready.map((a) => ({ kind: a.kind, name: a.name, ...(a.url && { url: a.url }) })),
        ...(escalate && { escalate: true as const }),
      };
      revoke(own);
      composer.setState((s) => ({ attachments: s.attachments.filter((a) => !own.has(a.id)) }));
      return { extra };
    },
    // The seller's message keeps the names and photo URLs only (stored with the chat), never the paths.
    userExtra: (extra) => {
      const sent = (extra as Partial<TurnExtra> | null)?.sent ?? [];
      return sent.length > 0 ? ({ attachments: sent } satisfies SentExtra) : undefined;
    },
    transport: async (input, handlers, signal) => {
      const { context = {}, attachments = [], escalate } = (input.extra ?? {}) as Partial<TurnExtra>;
      const body: EditWithAiInput = {
        message: input.message,
        uiLocale: deps.uiLocale,
        history: input.history,
        attachments,
        ...(context.pageId && { pageId: context.pageId }),
        ...(context.target && { target: context.target }),
        ...(context.lastTarget && { lastTarget: context.lastTarget }),
        ...(context.contentLocale && { contentLocale: context.contentLocale }),
        ...(escalate === true && { escalate: true }),
      };
      await deps.stream(
        body,
        {
          onStep: handlers.onStep,
          onDelta: handlers.onDelta,
          onError: (error) => {
            if (error === "aiNoCredits" && !signal.aborted) deps.onCredits?.(0);
            handlers.onError(error);
          },
          onResult: (turn) => {
            const view: EditWithAiView = {
              siteChanges: null,
              proposals: turn.proposals.map((p) => ({ ...p, status: "pending" as const })),
              cards: turn.cards,
              rejected: turn.rejected.length,
              links: cleanLinks(turn.links),
              ...(turn.escalate && Number.isInteger(turn.escalate.points) && turn.escalate.points > 0 && { escalate: { points: turn.escalate.points } }),
            };
            turns.set(view, turn);
            handlers.onResult(view);
          },
        },
        signal,
      );
    },
    // The ops go onto the canvas now, as one undo step of the editor.
    onResult: (view) => {
      const turn = turns.get(view);
      if (!turn) return { text: "" };
      let undoMarker: object | null = null;
      if (turn.siteChanges) {
        let outcome: AppliedSiteTurn;
        try {
          outcome = deps.applySiteTurn(turn.siteChanges);
        } catch {
          outcome = { applied: [], undoMarker: null, stale: true };
        }
        const { pageId, changed } = turn.siteChanges;
        // Several edits of one kind in one section read as one line.
        view.siteChanges = { lines: [...new Set(outcome.applied)], ...(outcome.stale ? { stale: true } : { pageId, changed }) };
        undoMarker = outcome.undoMarker;
      }
      if (typeof turn.creditsRemaining === "number") deps.onCredits?.(turn.creditsRemaining);
      return { text: turn.reply, creditsUsed: turn.creditsUsed, suggestions: turn.suggestions, messageId: turn.messageId, ...(undoMarker && { undoMarker }) };
    },
    canUndo: (marker) => typeof marker === "object" && marker !== null && deps.canUndo(marker),
    undo: (marker) => {
      if (typeof marker === "object" && marker !== null) deps.undo(marker);
    },
    canGoBack: (marker) => typeof marker === "object" && marker !== null && deps.canGoBack?.(marker) === true,
    goBack: (marker) => {
      if (typeof marker === "object" && marker !== null) deps.goBack?.(marker);
    },
  };
  // The closures above read `chat` only once a turn runs, after this line.
  const chat: AiChatStore<EditWithAiView> = createAiChatStore(config);

  // A stored chat's views are read back defensively, once.
  if (chat.store.getState().messages.some((m) => m.role === "assistant")) {
    chat.store.setState((s) => ({ messages: s.messages.map((m) => (m.role === "assistant" && m.view !== undefined ? { ...m, view: normalizeView(m.view) } : m)) }));
  }

  const findProposal = (actionId: string) => {
    for (const m of chat.store.getState().messages) {
      if (m.role !== "assistant" || !m.view) continue;
      const found = m.view.proposals.find((p) => p.actionId === actionId);
      if (found) return found;
    }
    return undefined;
  };

  const updateProposal = (actionId: string, patch: Partial<ProposalView>) =>
    chat.store.setState((s) => ({
      messages: s.messages.map((m) =>
        m.role === "assistant" && m.view?.proposals.some((p) => p.actionId === actionId)
          ? { ...m, view: { ...m.view, proposals: m.view.proposals.map((p) => (p.actionId === actionId ? { ...p, ...patch } : p)) } }
          : m,
      ),
    }));

  async function upload(id: string, kind: "image" | "file", file: File) {
    let signed: EditWithAiResult<EditWithAiUpload[]>;
    try {
      signed = await deps.actions.uploads({ files: [{ kind, type: file.type, size: file.size, name: file.name.trim().slice(0, EDIT_WITH_AI_LIMITS.fileName) || "file" }] });
    } catch {
      signed = { success: false, error: "generic" };
    }
    if (!hasAttachment(id)) return;
    const target = signed.success ? signed.data[0] : undefined;
    if (!target) {
      const error = !signed.success && signed.error === "uploadUnavailable" ? "uploadUnavailable" : !signed.success && signed.error === "attachmentInvalid" ? "type" : "upload";
      updateAttachment(id, { status: "error", error });
    } else {
      try {
        await deps.uploadFile(target, file);
        if (hasAttachment(id)) updateAttachment(id, { status: "ready", path: target.path, ...(target.url && { url: target.url }) });
      } catch {
        if (hasAttachment(id)) updateAttachment(id, { status: "error", error: "upload" });
      }
    }
    files.delete(id);
  }

  return {
    /** The `<AiChat>` store: messages, draft, the turn in flight, Stop and Undo. */
    chat,
    composer,

    /** Picked or dropped files: each becomes a chip and starts uploading at once. */
    addFiles(list: readonly File[]) {
      const added: PendingAttachment[] = [];
      const toUpload: { id: string; kind: "image" | "file"; file: File }[] = [];
      let count = composer.getState().attachments.filter((a) => a.status !== "error").length;
      for (const file of list) {
        const id = makeId();
        const checked = classifyFile(file);
        const name = file.name || "file";
        if ("error" in checked) {
          added.push({ id, kind: checked.kind, name, status: "error", error: checked.error });
          continue;
        }
        if (count >= EDIT_WITH_AI_LIMITS.attachments) {
          added.push({ id, kind: checked.kind, name, status: "error", error: "tooMany" });
          continue;
        }
        count += 1;
        const previewUrl = checked.kind === "image" && deps.objectUrl ? deps.objectUrl.create(file) : undefined;
        added.push({ id, kind: checked.kind, name, status: "uploading", ...(previewUrl && { previewUrl }) });
        toUpload.push({ id, kind: checked.kind, file });
        files.set(id, file);
      }
      composer.setState((s) => ({ attachments: [...s.attachments, ...added] }));
      for (const item of toUpload) void upload(item.id, item.kind, item.file);
    },

    removeAttachment(id: string) {
      const found = composer.getState().attachments.find((a) => a.id === id);
      if (found?.previewUrl) deps.objectUrl?.revoke(found.previewUrl);
      files.delete(id);
      composer.setState((s) => ({ attachments: s.attachments.filter((a) => a.id !== id) }));
    },

    async confirm(actionId: string) {
      const proposal = findProposal(actionId);
      if (!proposal || proposal.status !== "pending") return;
      updateProposal(actionId, { status: "confirming", error: undefined });
      let result: Awaited<ReturnType<ChatActions["confirm"]>>;
      try {
        result = await deps.actions.confirm(actionId);
      } catch {
        result = { success: false, error: "generic" };
      }
      if (!result.success) {
        updateProposal(actionId, { status: FINAL_CONFIRM_ERRORS.has(result.error) ? "failed" : "pending", error: result.error });
        return;
      }
      const product = productOfResult(result.data.tool, result.data.result);
      updateProposal(actionId, { status: "done", creditsUsed: result.data.creditsUsed, ...(product && { product }) });
      if (typeof result.data.creditsRemaining === "number") deps.onCredits?.(result.data.creditsRemaining);
      deps.onStoreChanged?.(result.data.tool, proposal.skill);
    },

    async cancel(actionId: string) {
      const proposal = findProposal(actionId);
      if (!proposal || proposal.status !== "pending") return;
      updateProposal(actionId, { status: "cancelling", error: undefined });
      let result: EditWithAiResult<null>;
      try {
        result = await deps.actions.cancel(actionId);
      } catch {
        result = { success: false, error: "generic" };
      }
      // An expired or missing action is as good as cancelled.
      if (result.success || result.error === "actionExpired" || result.error === "notFound") updateProposal(actionId, { status: "cancelled" });
      else updateProposal(actionId, { status: "pending", error: result.error });
    },

    /** Empties the chat (and its stored copy) and the composer's attachments. */
    clear() {
      revoke();
      files.clear();
      composer.setState({ attachments: [], waitingUploads: false });
      chat.clear();
    },
  };
}
