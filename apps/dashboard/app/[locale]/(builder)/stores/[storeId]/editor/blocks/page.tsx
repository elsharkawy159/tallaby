import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { codeModeGate, manualEditorHref } from "../editor-entry.lib";
import { codeBlocksEnabled } from "../server/editor-entry.data";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

/**
 * UI Blocks (ROADMAP F-119g builds the page here; code-blocks design §7.1).
 * Until then its links open Drag & Drop instead of a 404. The gate is the Code
 * Editor's (`../code/page.tsx`).
 */
export default async function StoreBlocksPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const [store, codeBlocks] = await Promise.all([loadStorePage(storeId), codeBlocksEnabled()]);
  const gate = codeModeGate({ builderEnabled: storeBuilderEnabled(store.sellerId), codeBlocks });
  if (gate === "notFound") notFound();
  redirect({ href: manualEditorHref(store.id), locale: await getLocale() });
}
