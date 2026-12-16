import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { loadUiBlocksInitial } from "../code/server/code-editor.data";
import { codeModeGate, manualEditorHref, UI_BLOCKS_AVAILABLE } from "../editor-entry.lib";
import { codeBlocksEnabled } from "../server/editor-entry.data";
import { UiBlocksPage } from "./ui-blocks-page.client";
import { UiBlocksSkeleton } from "./ui-blocks-skeleton";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeEditor.uiBlocks");
  return { title: t("title") };
}

/**
 * UI Blocks (ROADMAP F-119g, code-blocks design §7.1): the website's draft as
 * plain lists, for sellers who paste code from ChatGPT. The gate is the Code
 * Editor's (`../code/page.tsx`): 404 for a foreign or missing store, and with
 * the `code_blocks` or `code_sections` switch off the seller goes to Drag &
 * Drop, as while UI Blocks is hidden in code (`UI_BLOCKS_AVAILABLE`, owner
 * 2026-12-15, F-146g). Every action checks the store and the switches again.
 */
export default async function StoreBlocksPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return (
    <Suspense fallback={<UiBlocksSkeleton />}>
      <UiBlocksLoader storeId={storeId} />
    </Suspense>
  );
}

async function UiBlocksLoader({ storeId }: { storeId: string }) {
  const [store, codeBlocks] = await Promise.all([loadStorePageFor(storeId, "website.manage").then((page) => page.store), codeBlocksEnabled()]);
  const gate = codeModeGate({ builderEnabled: storeBuilderEnabled(store.sellerId), codeBlocks: codeBlocks && UI_BLOCKS_AVAILABLE });
  if (gate === "notFound") notFound();
  if (gate === "editor") redirect({ href: manualEditorHref(store.id), locale: await getLocale() });

  const initial = await loadUiBlocksInitial(store);
  if (!initial) notFound();
  return <UiBlocksPage initial={initial} />;
}
