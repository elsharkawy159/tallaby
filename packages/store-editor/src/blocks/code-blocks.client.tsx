"use client";

import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "zustand";
import { codeBytes, MAX_BLOCK_NAME_LENGTH } from "@workspace/lib/store-sites/blocks";
import { MAX_PAGE_CODE_BYTES, MAX_SECTIONS_PER_PAGE, type SectionInstance, isTemplatePage } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { findNode } from "@workspace/store-sections/render";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { useEditorAdapter } from "../adapter.client";
import type { BlockErrorKey, CodeImportSection, SavedBlock } from "../adapter.types";
import { useCodePreview } from "../code/code-preview.client";
import { isEmptyCode } from "../code/drawn-code.client";
import { codePreviewInput, type CodePreviewRunner, type CodePreviewTarget } from "../code/code-preview.lib";
import type { EditorCommands } from "../lib/editor-commands.lib";
import type { EditorStore } from "../state/editor.store";
import type { PasteSite } from "./import-preview.client";
import type { PasteAddResult, PasteCodeDialogProps, PasteLimits } from "./paste-code-dialog.client";
import { pageSlugFor, suggestBlockName } from "./paste-code.lib";

// The dialog, its preview and the prompt load only when it opens (never in the editor's first bundle).
const PasteCodeDialog = lazy(() => import("./paste-code-dialog.client"));

export type PasteRequest =
  /** `index`: the place between sections; null = after the selection. */
  | { mode: "insert"; index: number | null }
  | { mode: "replace"; sectionId: string; html?: string }
  | { mode: "page" };

export type SavedBlocksState = { status: "idle" | "loading" | "ready" | "error"; items: SavedBlock[] };

export type CodeBlocksApi = {
  /** Opens Paste code; null when the host has no converter (the `code_blocks` switch is off). */
  paste: ((request: PasteRequest) => void) | null;
  /** The page section a code node fills (`codeSectionIdOf`): what the Code tab's "Convert it" replaces. */
  sectionOf: (codeNodeId: string) => string | null;
  /** My Blocks; null when the host has none. */
  blocks: {
    state: SavedBlocksState;
    load: () => void;
    /** Section menu › Save to My Blocks: asks for a name. */
    save: (instance: SectionInstance) => void;
    rename: (blockId: string, name: string) => Promise<boolean>;
    remove: (blockId: string) => Promise<boolean>;
  } | null;
};

const NONE: CodeBlocksApi = { paste: null, sectionOf: () => null, blocks: null };
const CodeBlocksContext = createContext<CodeBlocksApi>(NONE);

/** Paste code and My Blocks, as this host offers them (both null = offered nowhere). */
export const useCodeBlocks = (): CodeBlocksApi => useContext(CodeBlocksContext);
/** Provides a ready API (tests); the editor uses `CodeBlocksProvider`. */
export const CodeBlocksValueProvider = CodeBlocksContext.Provider;

type Requests = { paste: PasteRequest | null; saving: SectionInstance | null };
const RequestsContext = createContext<{ requests: Requests; close: (key: keyof Requests) => void } | null>(null);

const useBlockErrorText = () => {
  const t = useTranslations("storeEditor.blocks.errors");
  const tErrors = useTranslations("storeEditor.errors");
  return useCallback((error: BlockErrorKey) => (error === "tooManyBlocks" || error === "blockTooLarge" || error === "invalidName" ? t(error) : tErrors(error)), [t, tErrors]);
};

/**
 * Paste code and My Blocks for one editor mount (ROADMAP F-119e). Wraps the
 * whole editor, so the panels, menus and dialogs can open them; `CodeBlocksHost`
 * draws the dialogs. A read-only store and a host without the adapter groups
 * get neither, and nothing of them is rendered or loaded.
 */
export function CodeBlocksProvider({
  store,
  readOnly,
  onOpen,
  children,
}: {
  store: EditorStore;
  readOnly: boolean;
  /** A dialog opens (phones close their panel sheet). */
  onOpen?: () => void;
  children: ReactNode;
}) {
  const { code, blocks } = useEditorAdapter();
  const t = useTranslations("storeEditor.blocks");
  const errorText = useBlockErrorText();
  const [requests, setRequests] = useState<Requests>({ paste: null, saving: null });
  const [state, setState] = useState<SavedBlocksState>({ status: "idle", items: [] });
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  const open = useCallback((patch: Partial<Requests>) => {
    onOpenRef.current?.();
    // After the menu or panel that asked has closed: it gives the focus and the pointer back first.
    setTimeout(() => setRequests((prev) => ({ ...prev, ...patch })), 0);
  }, []);
  const close = useCallback((key: keyof Requests) => setRequests((prev) => ({ ...prev, [key]: null })), []);

  const canPaste = Boolean(code?.importHtml) && !readOnly;
  const blocksApi = readOnly ? undefined : blocks;
  const api = useMemo<CodeBlocksApi>(
    () => ({
      paste: canPaste ? (request) => open({ paste: request }) : null,
      sectionOf: (codeNodeId) => codeSectionIdOf(store, codeNodeId),
      blocks: blocksApi
        ? {
            state,
            load: () => {
              if (state.status === "loading" || state.status === "ready") return;
              setState({ status: "loading", items: [] });
              void blocksApi.list().then(
                (result) => setState(result.success ? { status: "ready", items: result.data } : { status: "error", items: [] }),
                () => setState({ status: "error", items: [] }),
              );
            },
            save: (instance) => open({ saving: structuredClone(instance) }),
            rename: async (blockId, name) => {
              const result = await blocksApi.rename(blockId, name).catch(() => ({ success: false as const, error: "generic" as const }));
              if (!result.success) {
                toast.error(errorText(result.error));
                return false;
              }
              setState((prev) => ({ ...prev, items: prev.items.map((b) => (b.id === blockId ? { ...b, name: result.data.name } : b)) }));
              return true;
            },
            remove: async (blockId) => {
              const result = await blocksApi.remove(blockId).catch(() => ({ success: false as const, error: "generic" as const }));
              // Already gone (removed in another tab) is what the seller asked for.
              if (!result.success && result.error !== "notFound") {
                toast.error(errorText(result.error));
                return false;
              }
              setState((prev) => ({ ...prev, items: prev.items.filter((b) => b.id !== blockId) }));
              toast.success(t("removed"));
              return true;
            },
          }
        : null,
    }),
    [store, canPaste, blocksApi, state, open, errorText, t],
  );

  const saved = useCallback((block: SavedBlock) => setState((prev) => (prev.status === "ready" ? { ...prev, items: [block, ...prev.items] } : prev)), []);
  const value = useMemo(() => ({ requests, close }), [requests, close]);
  return (
    <CodeBlocksContext.Provider value={api}>
      <RequestsContext.Provider value={value}>
        {children}
        {blocksApi && requests.saving && <SaveBlockDialog instance={requests.saving} onSave={blocksApi.save} onSaved={saved} onClose={() => close("saving")} />}
      </RequestsContext.Provider>
    </CodeBlocksContext.Provider>
  );
}

/** Room left on the active page (its code counts with the shared header and footer, as Publish counts it). */
export function pasteLimits(store: EditorStore, request: PasteRequest): PasteLimits {
  const s = store.getState();
  const max = s.maxSections ?? MAX_SECTIONS_PER_PAGE;
  const chrome = codeBytes([s.header, s.footer]);
  const page = request.mode === "page" ? [] : ((s.pages.find((p) => p.id === s.activePageId) ?? s.pages[0])?.content.sections ?? []);
  const kept = request.mode === "replace" ? page.filter((section) => section.id !== request.sectionId) : page;
  return { sections: max - kept.length, codeBytes: MAX_PAGE_CODE_BYTES - chrome - codeBytes(kept) };
}

/**
 * Gives the canvas the previews the host already rendered for the parts just
 * put on the page, so they show at once. Skipped on the product page and when
 * the canvas language changed: those previews would be wrong.
 */
export function seedImportedPreviews(
  store: EditorStore,
  preview: { runner: Pick<CodePreviewRunner, "seed">; target: CodePreviewTarget } | null,
  parts: readonly CodeImportSection[],
  locale: string,
): void {
  const s = store.getState();
  const page = s.pages.find((p) => p.id === s.activePageId);
  if (!preview || !page || isTemplatePage(page) || s.locale !== locale) return;
  for (const part of parts) {
    if (isEmptyCode(part.preview)) continue;
    for (const section of page.content.sections) {
      const node = findNode(section.componentTree ?? [], part.nodeId);
      if (node) preview.runner.seed(codePreviewInput(node, { locale: s.locale, pageId: page.id }), part.preview);
    }
  }
}

/** The Paste code dialog of the editor. Inside `CodePreviewProvider`, so it can give the canvas its previews. */
export function CodeBlocksHost({ store, commands, catalog, site }: { store: EditorStore; commands: EditorCommands; catalog: PasteCodeDialogProps["catalog"]; site: PasteSite }) {
  const t = useTranslations("storeEditor.paste");
  const tErrors = useTranslations("storeEditor.errors");
  const { code, pages: pagesApi } = useEditorAdapter();
  const host = useContext(RequestsContext);
  const preview = useCodePreview();
  const locale = useStore(store, (s) => s.locale);
  const request = host?.requests.paste ?? null;
  if (!host || !request || !code?.importHtml) return null;

  const put = (sections: CodeImportSection[]): PasteAddResult => {
    const done =
      request.mode === "replace"
        ? commands.replaceWithImported(request.sectionId, sections)
        : commands.insertImported(sections, request.mode === "page" ? 0 : request.index);
    if (!done) return { ok: false, message: t("result.notAdded") };
    seedImportedPreviews(store, preview, sections, locale);
    toast.success(t("added", { count: sections.length }));
    return { ok: true };
  };

  const onAdd = async (sections: CodeImportSection[], page?: { name: string }): Promise<PasteAddResult> => {
    if (request.mode !== "page" || !page) return put(sections);
    if (!pagesApi) return { ok: false, message: tErrors("generic") };
    const s = store.getState();
    const name = { [s.defaultLocale]: page.name };
    const taken = s.pages.map((p) => p.slug);
    const slug = pageSlugFor(page.name, taken);
    let created = await pagesApi.create({ name, slug });
    // An address the store uses itself, or one taken in another tab: one more try with a longer one.
    if (!created.success && (created.error === "slugTaken" || created.error === "reservedSlug")) {
      created = await pagesApi.create({ name, slug: pageSlugFor(`${slug}-page`, taken) });
    }
    if (!created.success) return { ok: false, message: tErrors(created.error) };
    const { id, slug: savedSlug } = created.data;
    const now = store.getState();
    now.setPages([...now.pages, { id, slug: savedSlug, isHome: false, name, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }]);
    store.getState().setActivePage(id);
    return put(sections);
  };

  return (
    <Suspense fallback={null}>
      <PasteCodeDialog
        open
        onOpenChange={(open) => !open && host.close("paste")}
        mode={request.mode}
        importHtml={code.importHtml}
        locale={locale}
        catalog={catalog}
        site={site}
        limits={pasteLimits(store, request)}
        initialHtml={request.mode === "replace" ? request.html : undefined}
        onAdd={onAdd}
      />
    </Suspense>
  );
}

/** The page section whose only element is this code node; null in a header, a footer or a mixed section. */
export function codeSectionIdOf(store: EditorStore, nodeId: string): string | null {
  const s = store.getState();
  const page = s.pages.find((p) => p.id === s.activePageId) ?? s.pages[0];
  return page?.content.sections.find((section) => codeSectionNode(section.componentTree)?.id === nodeId)?.id ?? null;
}

/** The name dialog of Save to My Blocks. */
function SaveBlockDialog({
  instance,
  onSave,
  onSaved,
  onClose,
}: {
  instance: SectionInstance;
  onSave: NonNullable<ReturnType<typeof useEditorAdapter>["blocks"]>["save"];
  onSaved: (block: SavedBlock) => void;
  onClose: () => void;
}) {
  const t = useTranslations("storeEditor.blocks");
  const locale = useLocale();
  const errorText = useBlockErrorText();
  const [name, setName] = useState(() => suggestBlockName(instance, locale));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const save = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    const result = await onSave({ name: name.trim(), instance }).catch(() => ({ success: false as const, error: "generic" as const }));
    if (result.success) {
      onSaved(result.data);
      toast.success(t("saved"));
    }
    if (!mounted.current) return;
    setBusy(false);
    if (result.success) onClose();
    else setError(errorText(result.error));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("save")}</DialogTitle>
            <DialogDescription>{t("saveHint")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="save-block-name">{t("name")}</Label>
            <Input
              id="save-block-name"
              autoFocus
              value={name}
              maxLength={MAX_BLOCK_NAME_LENGTH}
              placeholder={t("namePlaceholder")}
              aria-invalid={Boolean(error)}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setName(event.target.value)}
            />
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || !name.trim()}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              {t("saveAction")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
