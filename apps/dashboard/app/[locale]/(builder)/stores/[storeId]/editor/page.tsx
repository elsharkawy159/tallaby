import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { SellerEditor } from "./seller-editor.client";
import { SmallScreenNoticeFrame } from "./small-screen-notice.client";
import { aiEditorHref, EDIT_WITH_AI_AVAILABLE, opensAiChat, resolveEditorEntry } from "./editor-entry.lib";
import { editorAiEnabled } from "./server/editor-entry.data";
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
 * every save goes through the editor actions, which check it again. It always
 * opens Drag & Drop, except `?mode=ai` (`resolveEditorEntry`).
 */
export default async function StoreEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ storeId }, query, aiEnabled] = await Promise.all([params, searchParams, editorAiEnabled()]);
  const entry = resolveEditorEntry(query, { aiEnabled });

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
        // `?ai=1` opens with the AI chat open (F-146g); without the agent there is none to open.
        openAgent={loaded.editorAgent && opensAiChat(query)}
      />
    </SmallScreenNoticeFrame>
  );
}
