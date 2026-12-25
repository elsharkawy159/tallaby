"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import { getPathname, useRouter } from "@/i18n/navigation";
import { askForAiPoints } from "@/lib/billing/ai-points.lib";
import { TOP_UP_TO_GO_ONLINE_HREF } from "@/lib/billing/top-up-to-go-online.lib";
import type { EditorAdapter, EditorAgentTurnExtra, EditorAgentTurnView, EditorCapabilities } from "@workspace/store-editor";
import { streamAiTurn } from "@workspace/store-editor/ai-chat";
import { sellerMediaAdapter } from "@/components/media/media-adapter.client";
import { createFormFromTemplate } from "@/app/[locale]/(main)/stores/[storeId]/website/forms/forms.server";
import { applyTemplate, templatePreview, undoTemplate } from "@/app/[locale]/(main)/stores/[storeId]/website/templates/templates.server";
import {
  createPage,
  deletePage,
  discardDraft,
  listForms,
  listRevisions,
  previewLink,
  previewProduct,
  publish,
  refreshEditorData,
  draftVersions,
  fillTranslations,
  reorderPages,
  restoreRevision,
  saveChrome,
  saveDesignSystem,
  saveDraft,
  siteStatus,
  unpublish,
  updatePage,
} from "./server/editor.server";
import { importStockPhoto, searchStockPhotos } from "./server/explore.server";
import { previewCodeNode } from "./server/code-preview.server";
import { importHtml, listBlocks, removeBlock, renameBlock, saveBlock } from "./server/code-blocks.server";
import { buildLibrarySection } from "./server/liquid-library.server";
import { editorAgentTurn } from "./server/editor-agent.server";
import { sellerPhotoHost } from "./ai-photos.client";
import { translateSiteWithAi } from "./server/ai-translate.server";
import { requestWelcomeGiftCheck } from "@/components/layout/welcome-gift.lib";
import { usePublishNeedsProductToast } from "@/lib/stores/publish-needs-product.client";
import { aiEditorHref, blocksEditorHref, codeEditorHref, DRAG_DROP_AI_AVAILABLE, manualEditorHref, UI_BLOCKS_AVAILABLE } from "./editor-entry.lib";

/** The seller's editor has everything. */
const SELLER_CAPABILITIES: EditorCapabilities = {
  pages: true,
  templates: true,
  forms: true,
  explore: true,
  mediaLibrary: true,
  revisions: true,
  unpublish: true,
  preview: true,
  industrySwitcher: false,
  designSystem: true,
  publishLabel: "site",
};

/**
 * The seller dashboard's EditorAdapter: thin wrappers over the seller-scoped
 * server actions for one store. Built in the browser (server actions are
 * imported here), so no functions cross the server/client boundary. Every
 * action re-checks the store against the session seller; `storeId` is only
 * the URL's id. `codeSections`: the `code_sections` switch, read by the page;
 * only then the adapter has `code` (Add › Code section and the Code tab).
 * `aiEditor`: editing with AI is on (`editorAiEnabled`), so the top bar gets
 * the "AI | Manual" switch; its links carry the seller's language.
 * `codeBlocks`: the `code_blocks` switch (F-119), which needs `codeSections`
 * too; only then the adapter has `code.importHtml` and `blocks`, and the top
 * bar's switch offers the Code Editor (and UI Blocks while `UI_BLOCKS_AVAILABLE`).
 * `openAgent`: the editor opens with the AI chat open (`?ai=1`, the chooser's
 * "Edit website with AI" card, F-146g); only with `editorAgent`.
 */
export function useSellerEditorAdapter(
  storeId: string,
  capabilities?: Partial<EditorCapabilities>,
  codeSections = false,
  editorAgent = false,
  aiEditor = false,
  codeBlocks = false,
  openAgent = false,
): EditorAdapter {
  // Callers may pass a fresh object each render; the adapter changes only when a value does.
  const overridesKey = JSON.stringify(capabilities ?? {});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- overridesKey stands for `capabilities`
  const merged = useMemo(() => ({ ...SELLER_CAPABILITIES, ...capabilities }), [overridesKey]);
  const router = useRouter();
  const locale = useLocale();
  const needsProduct = usePublishNeedsProductToast(storeId);
  return useMemo<EditorAdapter>(
    () => ({
      capabilities: merged,
      links: {
        aiEditor: aiEditor ? getPathname({ href: aiEditorHref(storeId), locale }) : null,
        manualEditor: aiEditor || codeBlocks ? getPathname({ href: manualEditorHref(storeId), locale }) : null,
        // UI Blocks is hidden for now (owner, 2026-12-15, F-146g).
        blocksEditor: codeBlocks && UI_BLOCKS_AVAILABLE ? getPathname({ href: blocksEditorHref(storeId), locale }) : null,
        codeEditor: codeBlocks ? getPathname({ href: codeEditorHref(storeId), locale }) : null,
      },
      saveDraft: (pageId, content, clientVersion) => saveDraft(storeId, pageId, content, clientVersion),
      saveDesignSystem: (designSystem, clientVersion) => saveDesignSystem(storeId, designSystem, clientVersion),
      saveChrome: (part, instance, clientVersion) => saveChrome(storeId, part, instance, clientVersion),
      draftVersions: () => draftVersions(storeId),
      refreshData: () => refreshEditorData(storeId),
      previewProduct: (productId, locale) => previewProduct(storeId, productId, locale),
      fillTranslations: async () => {
        const result = await fillTranslations(storeId);
        // The AI offer can't run without credits: the points pop-up opens over it.
        const ai = result.success ? result.data.ai : null;
        if (ai && ai.credits !== null && ai.credits < ai.cost) void askForAiPoints();
        return result;
      },
      ...(DRAG_DROP_AI_AVAILABLE && {
        translateWithAi: async () => {
          const result = await translateSiteWithAi(storeId);
          if (!result.success && result.error === "aiNoCredits") void askForAiPoints();
          return result;
        },
      }),
      publish: async () => {
        const result = await publish(storeId);
        // A new seller may have just earned the welcome gift (0119).
        if (result.success) requestWelcomeGiftCheck();
        // Offline for billing: the editor shows the message, and the seller lands on the wallet's top-up.
        else if (result.error === "topUpRequired") router.push(TOP_UP_TO_GO_ONLINE_HREF);
        // A never-published store needs a product first: our toast has the add button, so the editor shows none.
        else if (result.error === "noActiveProduct") {
          needsProduct();
          return { success: false, error: "cancelled" };
        }
        return result;
      },
      pages: {
        create: (input) => createPage(storeId, input),
        update: (pageId, input) => updatePage(storeId, pageId, input),
        remove: (pageId) => deletePage(storeId, pageId),
        reorder: (pageIds) => reorderPages(storeId, pageIds),
      },
      revisions: {
        list: () => listRevisions(storeId),
        restore: (revisionId) => restoreRevision(storeId, revisionId),
        discard: () => discardDraft(storeId),
      },
      unpublish: () => unpublish(storeId),
      siteStatus: () => siteStatus(storeId),
      previewLink: () => previewLink(storeId),
      templates: {
        apply: (key, editionId) => applyTemplate(storeId, key, editionId),
        preview: (key, editionId) => templatePreview(storeId, key, editionId),
        undo: () => undoTemplate(storeId),
      },
      forms: {
        list: () => listForms(storeId),
        createFromTemplate: (templateId) => createFormFromTemplate(storeId, templateId),
      },
      explore: {
        search: (query, page) => searchStockPhotos(storeId, query, page),
        import: (photoId) => importStockPhoto(storeId, photoId),
      },
      media: sellerMediaAdapter(storeId),
      // Always there for sellers; only its code ops need the `code_sections` switch (checked by the action).
      // The editor AI agent (F-83c): only while the `editor_agent` switch is on (the server checks it too).
      ...(editorAgent && {
        agent: {
          turn: async (input: Parameters<typeof editorAgentTurn>[1]) => {
            const result = await editorAgentTurn(storeId, input);
            if (!result.success && result.error === "aiNoCredits") void askForAiPoints();
            return result;
          },
          // The same turn streamed through the `sidebar` SSE route (F-142x); `turn` stays the non-streaming fallback.
          transport: ({ message, history, extra }, handlers, signal) =>
            streamAiTurn<EditorAgentTurnView>(
              `/api/stores/${encodeURIComponent(storeId)}/ai/sidebar`,
              { ...(extra as EditorAgentTurnExtra), message, history },
              {
                ...handlers,
                onError: (error) => {
                  if (error === "aiNoCredits") void askForAiPoints();
                  handlers.onError(error);
                },
              },
              signal,
            ),
          // Photos to tap under a reply (F-142).
          photos: sellerPhotoHost(storeId),
          // "Edit website with AI" (F-146g): open the chat when the editor opens.
          ...(openAgent && { openOnStart: true }),
        },
      }),
      ...(codeSections && {
        code: {
          preview: (input: Parameters<typeof previewCodeNode>[1]) => previewCodeNode(storeId, input),
          ...(codeBlocks && { importHtml: (input: Parameters<typeof importHtml>[1]) => importHtml(storeId, input) }),
        },
      }),
      ...(codeSections &&
        codeBlocks && {
          blocks: {
            list: () => listBlocks(storeId),
            save: (input: { name: string; instance: unknown }) => saveBlock(storeId, input),
            rename: (blockId: string, name: string) => renameBlock(storeId, blockId, name),
            remove: (blockId: string) => removeBlock(storeId, blockId),
          },
          // The Liquid library (F-146b): the editor offers it only when the page sent its cards (the `liquid_library` switch); the action checks it too.
          buildLibrarySection: (entryId: string) => buildLibrarySection(storeId, { entryId }),
        }),
    }),
    [storeId, merged, router, locale, needsProduct, codeSections, editorAgent, aiEditor, codeBlocks, openAgent],
  );
}
