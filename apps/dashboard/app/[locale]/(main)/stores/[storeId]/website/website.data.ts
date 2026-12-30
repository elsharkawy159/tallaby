import { notFound } from "next/navigation";
import { getStoreForEditor, getStoreSiteStatus, listStoreRevisions } from "@workspace/lib/store-sites/server";
import { ownChromeCode } from "@workspace/lib/store-sites/blocks/server";
import { LIVE_VIEW_PARAM, LIVE_VIEW_VALUE, storePreviewSecret } from "@workspace/lib/store-sites/preview";
import { storeHostname, storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import type { StoreRow } from "@workspace/lib/stores/server";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { aiEditHref, codeEditorHref } from "@/app/[locale]/(builder)/stores/[storeId]/editor/editor-entry.lib";
import { codeBlocksEnabled, editorAiEnabled } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor-entry.data";
import { loadEditorBrands, loadEditorCategories } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor.data";
import { chromeFilesOf } from "@workspace/store-sections/config";
import { contentWithThemeFiles, designSystemSchema, sectionInstanceSchema, type SectionInstance, pageKindField } from "@workspace/store-sections";
import type { ChromeInitial } from "./pages/chrome/chrome-workspace.client";
import type { WebsiteOverviewData, WebsitePageRow } from "./website.types";

/**
 * A /stores/[storeId]/website/… page: the store must be the session seller's
 * (404 otherwise, via loadStorePage) and the website builder must be rolled
 * out to this seller (STORE_BUILDER_SELLER_IDS, same flag as the editor).
 * Staff of a shared store need website.manage (F-09d); `sellerId` is then the OWNER's.
 */
export async function loadWebsiteStore(storeId: string): Promise<StoreRow> {
  const { store } = await loadStorePageFor(storeId, "website.manage");
  if (!storeBuilderEnabled(store.sellerId)) notFound();
  return store;
}

const toIso = (value: Date | string | null | undefined) =>
  value ? (value instanceof Date ? value.toISOString() : new Date(value).toISOString()) : null;

type EditorSnapshot = NonNullable<Awaited<ReturnType<typeof getStoreForEditor>>>;

function toPageRows(editor: EditorSnapshot): WebsitePageRow[] {
  return editor.pages.map((page) => ({
    id: page.id,
    slug: page.slug,
    isHome: page.isHome,
    ...pageKindField(page.kind),
    name: (page.name ?? {}) as { ar?: string; en?: string },
    seo: (page.seo ?? {}) as WebsitePageRow["seo"],
    showInNav: page.showInNav,
    updatedAt: toIso(page.updatedAt),
  }));
}

/** The store's draft pages, in menu order (seeds the scaffold for a new store). */
export async function loadWebsitePages(store: StoreRow): Promise<WebsitePageRow[]> {
  const editor = await getStoreForEditor(store.sellerId, store.id);
  if (!editor) notFound();
  return toPageRows(editor);
}

/**
 * Website › Header & footer: the draft pages, header, footer and look, the top
 * of the home page (under the header's preview), and the categories and brands
 * its menus list. The store must already be checked against the session seller;
 * every read is scoped to it. Never cached (drafts).
 */
export async function loadHeaderFooterScreen(store: StoreRow): Promise<{ pages: WebsitePageRow[]; chrome: Omit<ChromeInitial, "store" | "fontClassName"> }> {
  const catalog = { storeId: store.id, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const [editor, groups, brands, codeEditor] = await Promise.all([
    getStoreForEditor(store.sellerId, store.id),
    loadEditorCategories(store.sellerId, catalog),
    loadEditorBrands(store.sellerId, catalog),
    codeBlocksEnabled(),
  ]);
  if (!editor) notFound();
  // After the editor's read, which gives a new store its draft.
  const ownCode = await ownChromeCode(store.sellerId, store.id);
  const section = (value: unknown): SectionInstance | null => {
    const parsed = sectionInstanceSchema.safeParse(value);
    return parsed.success ? (parsed.data as SectionInstance) : null;
  };
  const designSystem = designSystemSchema.safeParse(editor.designSystem);
  const home = editor.pages.find((page) => page.isHome);
  const top = (contentWithThemeFiles((home?.draftContent ?? { sections: [] }) as { sections: SectionInstance[] }, editor.theme).sections ?? []).slice(0, 2);
  const locales = [...new Set((editor.store.supportedLocales ?? ["ar"]).map((locale) => (locale === "en" ? ("en" as const) : ("ar" as const))))];
  return {
    pages: toPageRows(editor),
    chrome: {
      header: section(editor.store.sharedHeader),
      footer: section(editor.store.sharedFooter),
      version: editor.store.chromeVersion,
      theme: chromeFilesOf(editor.theme),
      designSystem: designSystem.success ? designSystem.data : { colors: {}, typography: {}, spacing: {} },
      top: top.flatMap((value) => section(value) ?? []),
      categories: groups,
      brands,
      locales,
      defaultLocale: editor.store.defaultLocale === "en" ? "en" : "ar",
      codeEditor,
      ownCode,
    },
  };
}

export async function loadWebsiteOverview(store: StoreRow): Promise<WebsiteOverviewData> {
  // First, so a store that never opened the editor gets its draft scaffold
  // before the status compares drafts with the live revision.
  const pages = await loadWebsitePages(store);
  const [status, revisions, customDomain, aiEnabled, codeEditor] = await Promise.all([
    getStoreSiteStatus(store.sellerId, store.id),
    listStoreRevisions(store.sellerId, store.id, 10),
    findActiveCustomDomainForSubdomain(store.subdomain),
    editorAiEnabled(),
    codeBlocksEnabled(),
  ]);
  if (!status || !revisions) notFound();

  return {
    storeId: store.id,
    readOnly: store.status !== "active",
    liveUrl: storeUrl(store.subdomain, customDomain),
    hostname: storeHostname(store.subdomain, customDomain),
    defaultHostname: storeHostname(store.subdomain),
    siteStatus: status.siteStatus,
    isLive: status.isLive,
    hasUnpublishedChanges: status.hasUnpublishedChanges,
    templateChosen: status.templateChosen,
    lastPublishedAt: toIso(status.lastPublishedAt),
    previewEnabled: storePreviewSecret() !== null,
    liveViewUrl: `${storeUrl(store.subdomain, customDomain)}/?${LIVE_VIEW_PARAM}=${LIVE_VIEW_VALUE}`,
    editWithAiHref: aiEditHref(store.id, { aiEnabled }),
    editCodeHref: codeEditor ? codeEditorHref(store.id) : null,
    pageCount: pages.length,
    revisions: revisions.map((revision) => ({
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      createdAt: toIso(revision.createdAt)!,
      isLive: revision.isLive,
    })),
  };
}
