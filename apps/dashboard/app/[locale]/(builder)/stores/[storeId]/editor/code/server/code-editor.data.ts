import { loadSiteFiles } from "@workspace/lib/store-sites/blocks/server";
import { withoutSharedFiles } from "@workspace/lib/store-sites/site-files";
import { parseStoreApp } from "@workspace/lib/stores/app";
import { parseStoreHeroBanners } from "@workspace/lib/stores/hero-banners";
import type { StoreRow } from "@workspace/lib/stores/server";
import type { IdeInitial } from "@workspace/store-editor/ide/ide.client";
import type { UiBlocksInitial } from "@workspace/store-editor/ui-blocks/ui-blocks.client";
import { loadCodePreviewPages } from "../../server/code-preview.data";
import { loadEditorInitial } from "../../server/editor-initial.data";

/** What the page gives the Code Editor; the links are added in the browser, in the seller's language. */
export type CodeEditorInitial = Omit<IdeInitial, "links">;
/** What the page gives UI Blocks: the same, and what each page is called. */
export type UiBlocksPageInitial = Omit<UiBlocksInitial, "links">;

/**
 * Everything the Code Editor opens with. `store` is the row the page already
 * checked against the session seller; every read is scoped to that seller and
 * store again. The preview's data is Drag & Drop's own (`loadEditorInitial`).
 * Null when the store has no site to edit. Never cached (drafts).
 */
export async function loadCodeEditorInitial(store: StoreRow): Promise<CodeEditorInitial | null> {
  const loaded = await loadUiBlocksInitial(store);
  if (!loaded) return null;
  const { pageNames: _pageNames, ...initial } = loaded;
  return initial;
}

/** The same for UI Blocks, which names the pages as the Pages panel does. */
export async function loadUiBlocksInitial(store: StoreRow): Promise<UiBlocksPageInitial | null> {
  const [loaded, site, ar, en] = await Promise.all([
    loadEditorInitial(store),
    loadSiteFiles(store.sellerId, store.id),
    loadCodePreviewPages(store.sellerId, store.id, "ar"),
    loadCodePreviewPages(store.sellerId, store.id, "en"),
  ]);
  if (!loaded || !site.success) return null;
  const { initial } = loaded;
  return {
    storeId: initial.storeId,
    storeName: store.name,
    readOnly: initial.readOnly,
    isLive: initial.isLive,
    hasUnpublishedChanges: initial.hasUnpublishedChanges,
    previewEnabled: initial.previewEnabled,
    pageNames: Object.fromEntries(initial.pages.map((page) => [page.id, page.name])),
    site: { draft: withoutSharedFiles(site.data.draft), versions: site.data.versions },
    view: {
      store: initial.store,
      catalog: { products: initial.catalog.products, categories: initial.catalog.categories },
      pages: { ar, en },
      product: initial.previewProduct ?? null,
      locales: initial.locales,
      fontClassName: initial.fontClassName,
      heroBanners: parseStoreHeroBanners(store.settings),
      appInstall: parseStoreApp(store.settings).showDownloadButton,
    },
  };
}
