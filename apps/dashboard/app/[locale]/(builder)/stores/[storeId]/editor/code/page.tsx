import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { codeModeGate } from "../editor-entry.lib";
import { codeBlocksEnabled } from "../server/editor-entry.data";
import { CodeEditor } from "./code-editor.client";
import { CodeEditorSkeleton } from "./code-editor-skeleton";
import { loadCodeEditorInitial } from "./server/code-editor.data";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeEditor.ide");
  return { title: t("title") };
}

/**
 * The Code Editor (ROADMAP F-119f, code-blocks design §7.2): the website's
 * draft as files. The store is checked like the editor's (404 for a foreign or
 * missing store); with the `code_blocks` or `code_sections` switch off the
 * seller goes to the editor. Every action checks both again.
 */
export default async function StoreCodeEditorPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return (
    <Suspense fallback={<CodeEditorSkeleton />}>
      <CodeEditorLoader storeId={storeId} />
    </Suspense>
  );
}

async function CodeEditorLoader({ storeId }: { storeId: string }) {
  const [store, codeBlocks] = await Promise.all([loadStorePage(storeId), codeBlocksEnabled()]);
  const gate = codeModeGate({ builderEnabled: storeBuilderEnabled(store.sellerId), codeBlocks });
  if (gate === "notFound") notFound();
  if (gate === "editor") redirect({ href: `/stores/${encodeURIComponent(store.id)}/editor`, locale: await getLocale() });

  const initial = await loadCodeEditorInitial(store);
  if (!initial) notFound();
  return <CodeEditor initial={initial} />;
}
