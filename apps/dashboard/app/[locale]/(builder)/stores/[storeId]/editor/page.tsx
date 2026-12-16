import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { SellerEditor } from "./seller-editor.client";
import { SmallScreenNoticeFrame } from "./small-screen-notice.client";
import { EditorEntryChooser } from "./editor-entry-chooser";
import { aiEditorHref, EDIT_WITH_AI_AVAILABLE, opensAiChat, resolveEditorEntry } from "./editor-entry.lib";
import { EditorEntrySkeleton } from "./editor-entry-skeleton";
import { codeBlocksEnabled, editorAiEnabled } from "./server/editor-entry.data";
import { loadEditorInitial } from "./server/editor-initial.data";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeEditor");
  return { title: t("title") };
}

/**
 * Website editor for one store (PLAN.md P4-06). The store id comes from the
 * URL and is checked by loadStorePageFor (404 for a foreign or missing store;
 * staff of a shared store need website.manage, F-09d);
 * every save goes through the editor actions, which check it again. While AI,
 * or UI Blocks and the Code Editor, are on, a bare /editor first asks how to
 * edit (`resolveEditorEntry`).
 */
export default async function StoreEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ storeId }, query, aiEnabled, codeBlocks] = await Promise.all([params, searchParams, editorAiEnabled(), codeBlocksEnabled()]);
  // Which way to edit (owner, 2026-11-26 and 2026-12-02). Decided before any editor data loads,
  // so the choice streams its skeleton at once and reads only the checked store.
  const entry = resolveEditorEntry(query, { aiEnabled, codeBlocks });
  if (entry === "choose") {
    return (
      <Suspense fallback={<EditorEntrySkeleton />}>
        <EditorEntryChooser storeId={storeId} aiEnabled={aiEnabled} codeBlocks={codeBlocks} />
      </Suspense>
    );
  }

  const { store } = await loadStorePageFor(storeId, "website.manage");
  if (!storeBuilderEnabled(store.sellerId)) notFound();
  if (entry === "ai") redirect({ href: aiEditorHref(store.id), locale: await getLocale() });

  // The same load as the AI layout (`ai/page.tsx`).
  const loaded = await loadEditorInitial(store);
  if (!loaded) notFound();

  return (
    <SmallScreenNoticeFrame>
      {/* The "AI | Manual" switch shows only while AI is on (the switch and an AI provider) and Edit with AI is available in code. */}
      <SellerEditor
        initial={loaded.initial}
        codeSections={loaded.codeSections}
        codeBlocks={loaded.codeBlocks}
        editorAgent={loaded.editorAgent}
        aiEditor={aiEnabled && EDIT_WITH_AI_AVAILABLE}
        // "Edit website with AI" (F-146g): `?ai=1` opens the chat; without the agent there is none to open.
        openAgent={loaded.editorAgent && opensAiChat(query)}
      />
    </SmallScreenNoticeFrame>
  );
}
