import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { codeFileLink, codeModeGate } from "../editor-entry.lib";
import { codeBlocksEnabled } from "../server/editor-entry.data";
import { CodeEditor } from "./code-editor.client";
import { CodeEditorSkeleton } from "./code-editor-skeleton";
import { loadCodeEditorInitial } from "./server/code-editor.data";
import { codeEditorAiEnabled } from "./server/code-editor-ai-gate.server";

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
 * seller goes to the editor. Every action checks both again. `?file=header`
 * opens that file, `&convert=1` also asks to turn it into code (`codeFileHref`).
 */
export default async function StoreCodeEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ storeId }, query] = await Promise.all([params, searchParams]);
  return (
    <Suspense fallback={<CodeEditorSkeleton />}>
      <CodeEditorLoader storeId={storeId} link={codeFileLink(query)} />
    </Suspense>
  );
}

async function CodeEditorLoader({ storeId, link }: { storeId: string; link: ReturnType<typeof codeFileLink> }) {
  const [store, codeBlocks] = await Promise.all([loadStorePageFor(storeId, "website.manage").then((page) => page.store), codeBlocksEnabled()]);
  const gate = codeModeGate({ builderEnabled: storeBuilderEnabled(store.sellerId), codeBlocks });
  if (gate === "notFound") notFound();
  if (gate === "editor") redirect({ href: `/stores/${encodeURIComponent(store.id)}/editor`, locale: await getLocale() });

  // The AI panel (F-142p) shows only when its turn would run: the same gate as the turn itself.
  const [initial, aiEnabled] = await Promise.all([loadCodeEditorInitial(store), codeEditorAiEnabled(store.sellerId)]);
  if (!initial) notFound();
  return <CodeEditor initial={{ ...initial, ...link }} aiEnabled={aiEnabled && !initial.readOnly} />;
}
