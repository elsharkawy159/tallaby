"use client";

import type { ChromeFiles } from "@workspace/store-sections/config";
import { isTemplatePage } from "@workspace/store-sections";
import "./editor-chrome.css";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useStore } from "zustand";
import type { DesignSystem, SectionInstance, SiteLocale } from "@workspace/store-sections";
import { pageHasStockBadge } from "@workspace/store-sections/low-stock";
import type { EditorLibraryCard } from "./lib/liquid-library.lib";
import {
  CLASSIC_TOKENS,
  collectCatalogQueries,
  collectContentQueries,
  designSystemToTokens,
  storeSectionRegistry,
  type ProductDetail,
  type RenderContext,
  type SectionPreset,
  type StoreProfile,
} from "@workspace/store-sections/render";
import { X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { SheetTitle } from "@workspace/ui/components/sheet";
import { cn } from "@workspace/ui/lib/utils";
import { MediaPicker } from "./media/media-picker.client";
import { findIndustry } from "./lib/industries.lib";
import { EditorDndProvider } from "./dnd/editor-dnd.client";
import { DeviceBanner } from "./canvas/device-banner.client";
import { PreviewProductPicker } from "./canvas/preview-product-picker.client";
import { offersProductParts } from "./lib/editor-pages.lib";
import { usePreviewProduct } from "./state/use-preview-product.client";
import { EditorCanvas } from "./canvas/editor-canvas.client";
import { LogoUploader } from "./canvas/logo-uploader.client";
import { createEditorCommands } from "./lib/editor-commands.lib";
import { QuickInsertDialog, ShortcutsDialog } from "./shell/editor-dialogs.client";
import { EditorRail } from "./shell/editor-rail.client";
import { EditorSheet } from "./shell/editor-sheet.client";
import { EditorAssistantHost, EditorAssistantSplit, type EditorAssistantApi } from "./shell/editor-assistant.client";
import { PhoneActionBar } from "./shell/phone-action-bar.client";
import { EditorSidebar } from "./inspector/editor-sidebar.client";
import { EditorTopbar } from "./shell/editor-topbar.client";
import { AiTranslateDialog, type AiTranslateOffer } from "./shell/ai-translate-dialog.client";
import type { EditorCatalogSnapshot } from "./editor.dto";
import { DataActionButton, DataRetryButton } from "./canvas/data-action.client";
import { failedNeeds } from "./lib/editor-data.lib";
import { useEditorData } from "./state/use-editor-data.client";
import { getInstance, imageSpotOf, isImageSelection, refOf, setImageAt } from "./lib/editor-selection.lib";
import { storeDataCounts } from "./lib/editor-library.lib";
import { dropUnknownSections, resolveCanvasCatalog, resolveCanvasContent } from "./lib/editor.lib";
import { EditorAdapterProvider, useEditorAdapter, useEditorLinks } from "./adapter.client";
import type { EditorAdapter } from "./adapter.types";
import { createEditorStore, type EditorPage, type EditorState, type EditorStore, type Rail } from "./state/editor.store";
import { AddPanel } from "./panels/add/add-panel.client";
import { BrandPanel } from "./panels/brand-panel.client";
import { FormsPanel } from "./panels/forms-panel.client";
import { LayersPanel } from "./panels/layers-panel.client";
import { MediaPanel } from "./panels/media-panel.client";
import { PagesPanel, nameOf } from "./panels/pages-panel.client";
import { railEnabled, versionHistory } from "./shell/capabilities.lib";
import { VersionHistoryDialog } from "./shell/version-history-dialog.client";
import { PrePublishDialog } from "./shell/pre-publish-dialog.client";
import { answerLostRequests } from "./lib/lost-requests.lib";
import { prePublishIssues, requestPublish, selectIssue, type PrePublishIssue } from "./lib/pre-publish.lib";
import type { TemplateCardView } from "./templates.dto";
import { useDeviceCommands } from "./state/use-device-commands.client";
import { useEditorAutosave } from "./state/use-editor-autosave.client";
import { useDraftWatch } from "./state/use-draft-watch.client";
import { useEditorShortcuts } from "./state/use-editor-shortcuts.client";
import { useStorePreview } from "./state/use-store-preview.client";
import { useShopPage } from "./preview/page-part.client";
import { useIsBelowLg, useIsBelowXl } from "./state/use-media-query.client";
import { CodePreviewProvider, renderCanvasCodeNode } from "./code/code-preview.client";
import { CodeBlocksHost, CodeBlocksProvider } from "./blocks/code-blocks.client";

type Catalog = EditorCatalogSnapshot;

export type { EditorAssistantApi, EditorAssistantApplied, EditorAssistantRequest, EditorAssistantTurn } from "./shell/editor-assistant.client";
export type { AgentMention } from "./lib/editor-agent.lib";

/** The host's assistant (a chat) for the AI layout: rendered beside the canvas with the editor's API. */
export type EditorAssistant = (api: EditorAssistantApi) => ReactNode;

export type EditorInitial = {
  storeId: string;
  storeUrl: string;
  store: StoreProfile;
  readOnly: boolean;
  pages: EditorPage[];
  header: SectionInstance | null;
  footer: SectionInstance | null;
  designSystem: DesignSystem;
  designVersion: number;
  /** stores.chrome_version: one counter for the header and footer drafts. */
  chromeVersion: number;
  defaultLocale: SiteLocale;
  locales: SiteLocale[];
  catalog: Catalog;
  /** `all` or `selected` (D24): where "add products" sends the seller. */
  catalogMode: string;
  isLive: boolean;
  /** The drafts differ from the live revision (getStoreSiteStatus). */
  hasUnpublishedChanges: boolean;
  /** STORE_PREVIEW_SECRET is configured (P4-08). */
  previewEnabled: boolean;
  /** Add › Themes: the gallery and this store's current template. Left out where the host has no Themes tab. */
  templates?: { currentKey: string; items: TemplateCardView[] };
  /** Class names defining the store font variables (website/_components/store-fonts.ts). */
  fontClassName: string;
  /** Store category from Store settings › General (Explore tab searches). */
  category: { en: string | null; ar: string | null };
  /**
   * The product page canvas's first product (the newest the store shows); null or
   * unset draws DEMO_PRODUCT (template and section editing, a store without products).
   */
  previewProduct?: ProductDetail | null;
  /** Library section presets for Add › Sections (Task 10); the built-in library when unset. */
  presets?: SectionPreset[];
  /** Add › Sections with the Liquid library (F-146b, the `liquid_library` switch): only these cards are listed; the host builds a section from one (`adapter.buildLibrarySection`). Unset = the switch is off. */
  liquidLibrary?: readonly EditorLibraryCard[];
  /** Industry id for photo slots; found from `category` when unset. */
  industry?: string;
  /** The theme's header and footer files (F-148), when it has them (`chromeFilesOf`). */
  chromeFiles?: ChromeFiles | null;
  /** Most sections the page may hold (section editing: 1). */
  maxSections?: number;
  /** Top-bar label when editing a template or a section. */
  title?: string;
};

/**
 * The website editor. Every server call goes through `adapter` (the host's
 * EditorAdapter: seller dashboard, admin, template or section editing), and
 * panels the host does not support (`adapter.capabilities`) are not shown.
 * With `assistant` it opens in the AI layout: the same top bar, the host's
 * assistant in a resizable panel and the canvas, with no rail, panels or
 * inspector (`shell/editor-assistant.client.tsx`).
 */
export function StoreEditor({ initial, adapter, assistant }: { initial: EditorInitial; adapter: EditorAdapter; assistant?: EditorAssistant }) {
  const safe = useMemo(() => answerLostRequests(adapter), [adapter]);
  return (
    <EditorAdapterProvider adapter={safe}>
      <EditorRoot initial={initial} assistant={assistant} />
    </EditorAdapterProvider>
  );
}

type Draft = Pick<EditorState, "pages" | "header" | "footer" | "designSystem">;
const sameDraft = (a: Draft, b: Draft) => a.pages === b.pages && a.header === b.header && a.footer === b.footer && a.designSystem === b.designSystem;

const PUBLISHED_MESSAGE = { site: "published", section: "publishedSection", templateVersion: "publishedTemplate" } as const;

function EditorRoot({ initial, assistant }: { initial: EditorInitial; assistant?: EditorAssistant }) {
  const t = useTranslations("storeEditor");
  const storeRef = useRef<EditorStore | null>(null);
  const droppedRef = useRef(0);
  if (!storeRef.current) {
    // Drafts may still hold removed coded sections; they would block every save.
    const clean = dropUnknownSections(initial, storeSectionRegistry.allowedSections());
    const store = createEditorStore({
      pages: clean.pages,
      header: clean.header,
      footer: clean.footer,
      designSystem: initial.designSystem,
      designVersion: initial.designVersion,
      chromeVersion: initial.chromeVersion,
      defaultLocale: initial.defaultLocale,
      industry: initial.industry ?? findIndustry(initial.category)?.id,
      storeName: initial.store.name,
      presets: initial.presets,
      liquidLibrary: initial.liquidLibrary,
      chromeFiles: initial.chromeFiles,
      maxSections: initial.maxSections,
    });
    if (clean.dropped) store.setState({ dirtyPages: clean.dirtyPages, dirtyChrome: clean.dirtyChrome, saveStatus: "unsaved" });
    storeRef.current = store;
    droppedRef.current = clean.dropped;
  }
  useEffect(() => {
    if (droppedRef.current) toast.info(t("legacySectionsDropped", { count: droppedRef.current }), { id: "legacy-sections" });
  }, [t]);
  return <EditorShell initial={initial} store={storeRef.current} assistant={assistant} />;
}

/**
 * The editor layout (P4B-03, like the reference workspace): top bar, tab
 * rail and its panel, the canvas, and the Content/Style sidebar.
 */
function EditorShell({ initial, store, assistant }: { initial: EditorInitial; store: EditorStore; assistant?: EditorAssistant }) {
  const t = useTranslations("storeEditor");
  const adapter = useEditorAdapter();
  const { capabilities } = adapter;
  const uiLocale = useLocale();
  const pages = useStore(store, (s) => s.pages);
  const activePageId = useStore(store, (s) => s.activePageId);
  const libraryCards = useStore(store, (s) => s.liquidLibrary);
  const header = useStore(store, (s) => s.header);
  const footer = useStore(store, (s) => s.footer);
  const designSystem = useStore(store, (s) => s.designSystem);
  const locale = useStore(store, (s) => s.locale);
  const defaultLocale = useStore(store, (s) => s.defaultLocale);
  const device = useStore(store, (s) => s.device);
  // Section/template editing: the industry switcher picks the photos for slots (canvas only).
  const slotIndustry = useStore(store, (s) => (capabilities.industrySwitcher ? (s.industry ?? "general") : undefined));
  const rail = useStore(store, (s) => s.rail);
  const { flush, saveStatus } = useEditorAutosave(store);
  const { byAdmin: changedByAdmin } = useDraftWatch(store, adapter);
  const [publishing, setPublishing] = useState(false);
  const [isLive, setIsLive] = useState(initial.isLive);
  // Any draft edit (pages, chrome, design) counts until the next publish; reverted edits still count.
  const [hasChanges, setHasChanges] = useState(() => initial.hasUnpublishedChanges || store.getState().saveStatus !== "saved");
  useEffect(
    () =>
      store.subscribe((s, prev) => {
        if (!sameDraft(s, prev)) setHasChanges(true);
      }),
    [store],
  );
  const [panelOpen, setPanelOpen] = useState(true);
  // Below lg (phones, small tablets) the panel and the inspector are bottom sheets.
  /** The AI layout's canvas only shows the store: no upload, manage or retry buttons on it (F-153). */
  const pickOnly = Boolean(assistant);
  const compact = useIsBelowLg();
  // Small laptops (1024–1279px): the panel floats over the canvas, so the page keeps its desktop width (owner, F-74).
  const floatingPanel = useIsBelowXl() && !compact;
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [quickInsert, setQuickInsert] = useState<{ open: boolean; index: number | null }>({ open: false, index: null });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  // AI layout, below lg: the canvas opens in a sheet over the chat.
  const [canvasSheetOpen, setCanvasSheetOpen] = useState(false);
  const showCanvas = useCallback(() => setCanvasSheetOpen(true), []);
  const preview = useStorePreview(previewLinkOf(adapter), flush);
  // Store data refreshes when the seller comes back to this tab (P4B-05); forms also refresh from the Forms tab.
  const { data: catalog, state: dataState, refresh: refreshData, setForms } = useEditorData(initial.catalog);
  const forms = catalog.forms;
  const forceRefreshData = useCallback(() => void refreshData(true), [refreshData]);
  const baseCommands = useMemo(() => createEditorCommands(store), [store]);
  const commands = useDeviceCommands(store, baseCommands);

  // The panel opens closed on small screens, so the canvas keeps the whole width.
  useEffect(() => {
    if (compact || floatingPanel) setPanelOpen(false);
    if (!compact) setInspectorOpen(false);
  }, [compact, floatingPanel]);
  // Small screens (Claude Design mobile): a selection shows the action bar, and its Edit button
  // opens the inspector sheet; clearing the selection closes the sheet.
  const panelSheetOpen = compact && panelOpen && railEnabled(rail, capabilities);
  useEffect(() => {
    if (!compact) return;
    return store.subscribe((s, prev) => {
      if (s.selection !== prev.selection && !s.selection) setInspectorOpen(false);
      // A tap on the burger or the bottom bar goes straight to its card.
      if (s.chromeFocus && s.chromeFocus !== prev.chromeFocus) setInspectorOpen(true);
    });
  }, [store, compact]);
  // Small screens: a tap that inserts from a panel sheet closes the sheet.
  const panelCommands = useMemo(() => {
    if (!compact) return commands;
    const closeAfter =
      <A extends unknown[], R>(run: (...args: A) => R) =>
      (...args: A): R => {
        const result = run(...args);
        if (result !== false) setPanelOpen(false);
        return result;
      };
    return {
      ...commands,
      addElement: closeAfter(commands.addElement),
      addPreset: closeAfter(commands.addPreset),
      addLibraryPreset: closeAfter(commands.addLibraryPreset),
      // A Liquid library card (F-147h): the sheet closes once the built section is on the page.
      addLibrarySection: closeAfter(commands.addLibrarySection),
      addFormSection: closeAfter(commands.addFormSection),
      addCodeSection: closeAfter(commands.addCodeSection),
      insertBlock: closeAfter(commands.insertBlock),
      applyImage: closeAfter(commands.applyImage),
      applyTemplatePage: closeAfter(commands.applyTemplatePage),
    };
  }, [compact, commands]);

  const shortcutActions = useMemo(
    () => ({
      save: () => void flush(),
      quickInsert: () => setQuickInsert({ open: true, index: null }),
      showShortcuts: () => setShortcutsOpen(true),
    }),
    [flush],
  );
  const onFrameKeyDown = useEditorShortcuts(store, commands, shortcutActions, pickOnly);

  const page = pages.find((p) => p.id === activePageId) ?? pages[0]!;
  // The product page draws one product (ctx.product): the preview product, else the demo one.
  const productPage = offersProductParts(page);
  const previewProduct = usePreviewProduct(adapter, initial.previewProduct, initial.defaultLocale, locale);
  const product = productPage ? previewProduct.product : undefined;
  // A picture hovered in Images/Explore: drawn on the canvas only (the drafts are untouched).
  const imagePreview = useStore(store, (s) => s.imagePreview);
  const selection = useStore(store, (s) => s.selection);
  const shown = useMemo(() => {
    const plain = { sections: page.content.sections, header, footer };
    if (!imagePreview || !selection) return plain;
    const instance = getInstance({ content: page.content, header, footer }, refOf(selection));
    const spot = imageSpotOf(instance, selection);
    if (!instance || !spot) return plain;
    const next = setImageAt(instance, spot, imagePreview, { locale, defaultLocale });
    if (selection.target === "page") return { ...plain, sections: plain.sections.map((s) => (s.id === instance.id ? next : s)) };
    return { ...plain, [selection.target]: next };
  }, [imagePreview, selection, page.content, header, footer, locale, defaultLocale]);
  const navPages = pages.filter((p) => !p.isHome && p.showInNav).length;
  // The bottom bar's page items follow the pages' current slugs (F-74).
  const bottomNavPages = useMemo(
    () => pages.filter((p) => !p.isHome && !isTemplatePage(p)).map((p) => ({ id: p.id, slug: p.slug, name: nameOf(p.name, locale) })),
    [pages, locale],
  );
  const counts = useMemo(
    () =>
      storeDataCounts({
        products: catalog.products,
        categories: catalog.categories,
        forms,
        contact: initial.store.contact,
        navPages,
        brands: catalog.brands,
        reviews: catalog.reviewStats ? catalog.reviewStats.count : null,
        coupons: catalog.coupons?.filter((c) => c.live) ?? null,
        posts: catalog.posts,
      }),
    [catalog.products, catalog.categories, forms, initial.store.contact, navPages, catalog.brands, catalog.reviewStats, catalog.coupons, catalog.posts],
  );
  const openPages = () => {
    store.getState().setRail("pages");
    setPanelOpen(true);
  };
  const dataStore = { id: initial.storeId, catalogMode: initial.catalogMode };
  const libraryWide = useStore(store, (s) => s.libraryWide && s.rail === "add" && s.addTab === "sections");
  // The store logo is set in Brand identity (Website › Design), which the canvas opens in a new tab while
  // there is none; the store data refresh on coming back carries the new one (for hosts that report it).
  const logoUrl = catalog.logoUrl !== undefined ? catalog.logoUrl : (initial.store.logoUrl ?? null);
  const profile = useMemo(() => ({ ...initial.store, logoUrl }), [initial.store, logoUrl]);
  const designHref = useEditorLinks(initial.storeId).design;
  // Code sections (F-101e): the canvas shows the host's server preview of each code node.
  const codeEditing = Boolean(adapter.code);
  const brandHref = designHref && !initial.readOnly ? `${designHref}#brand` : null;

  // What does not change with page edits (also used by the Add panel's section previews).
  const baseCtx = useMemo<Omit<RenderContext, "pages" | "catalog">>(
    () => ({
      mode: "edit",
      locale,
      dir: locale === "ar" ? "rtl" : "ltr",
      store: profile,
      Link: ({ href, className, children, ...rest }) => (
        <a href={href} className={className} data-part={rest["data-part"]}>
          {children}
        </a>
      ),
      imageUrl: (src) => (src && /^(https?:)?\/\//.test(src) ? src : src ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sellers/${src}` : null),
      formatDate: (iso) => {
        const date = new Date(iso);
        return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(date);
      },
      formatPrice: (amount) => new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { style: "currency", currency: profile.currency ?? "EGP", maximumFractionDigits: 0 }).format(amount),
      renderCartButton: () => <span className="inline-flex h-9 items-center rounded-full border border-(--sf-line) px-3 text-sm">🛒</span>,
      renderAddToCart: () => <span className="inline-flex h-8 items-center justify-center rounded-md bg-(--sf-brand) px-3 text-xs font-semibold text-white">{t("canvas.addToCart")}</span>,
      renderWishlistButton: () => <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full border border-(--sf-line) bg-(--sf-paper) text-sm">♡</span>,
      // Static preview of this store's forms (no renderForm in the canvas).
      forms: Object.fromEntries(forms.map((f) => [f.id, f.form])),
      ...(slotIndustry && { industry: slotIndustry }),
      ...(product && { product }),
      ...(brandHref && !pickOnly && {
        renderLogoUploader: (size: "md" | "lg") => <LogoUploader size={size} label={t("logo.upload")} href={brandHref} />,
      }),
      ...(codeEditing && { renderCodeNode: renderCanvasCodeNode }),
    }),
    [locale, forms, profile, t, slotIndustry, product, brandHref, codeEditing, pickOnly],
  );

  const shopPage = useShopPage(page.kind);
  const ctx = useMemo<RenderContext>(() => {
    const sections = [...page.content.sections, ...(header ? [header] : []), ...(footer ? [footer] : [])];
    return {
      ...baseCtx,
      ...shopPage,
      pages: pages
        .filter((p) => p.isHome || p.showInNav)
        .map((p) => ({ name: nameOf(p.name, locale), href: p.isHome ? "/" : `/${p.slug}`, isHome: p.isHome })),
      catalog: { ...resolveCanvasCatalog(collectCatalogQueries(sections, storeSectionRegistry, { product }), catalog, locale), counts },
      content: resolveCanvasContent(collectContentQueries(sections, storeSectionRegistry), catalog.posts),
      editorData: {
        state: dataState,
        failed: failedNeeds(catalog.failed),
        renderAction: (need, label) => pickOnly ? null : <DataActionButton need={need} label={label} store={dataStore} onOpenPages={openPages} />,
        renderRetry: (label) => pickOnly ? null : <DataRetryButton label={label} onRetry={() => void refreshData(true)} />,
      },
      // As on the storefront: a placed low-stock badge (F-34d) takes the alert over from the stock line.
      ...(product && { stockBadgeOnPage: pageHasStockBadge(page.content.sections) }),
    };
    // openPages and dataStore only read stable values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseCtx, shopPage, page.content.sections, header, footer, pages, locale, catalog, counts, dataState, refreshData]);

  // The store's --sf-* colors on the editor too, so color swatches show the real theme
  // (only --sf-* keys: the dashboard's own tokens stay untouched).
  const themeVars = useMemo(
    () => Object.fromEntries(Object.entries({ ...CLASSIC_TOKENS, ...designSystemToTokens(designSystem) }).filter(([key]) => key.startsWith("--sf-"))),
    [designSystem],
  );

  const onPublish = async () => {
    setPublishing(true);
    try {
      const saved = await flush();
      if (!saved) {
        toast.error(t(store.getState().saveStatus === "conflict" ? "errors.versionConflict" : "errors.saveFirst"));
        return;
      }
      const sent = store.getState();
      const result = await adapter.publish();
      if (result.success) {
        setIsLive(true);
        // Changed while it was publishing: that isn't live yet.
        setHasChanges(!sameDraft(sent, store.getState()));
        toast.success(t(PUBLISHED_MESSAGE[capabilities.publishLabel], { number: result.data.revisionNumber }));
      } else if (result.error !== "cancelled") {
        toast.error(t(`errors.${result.error}`));
      }
    } finally {
      setPublishing(false);
    }
  };

  // The check before Publish (F-147g): local and quick; the dialog opens only when something needs fixing.
  const [review, setReview] = useState<PrePublishIssue[] | null>(null);
  const onPublishClick = () => {
    if (capabilities.publishLabel !== "site") return void onPublish();
    const s = store.getState();
    const issues = prePublishIssues({ pages: s.pages, header: s.header, footer: s.footer, defaultLocale: s.defaultLocale, locales: initial.locales, uiLocale });
    requestPublish(issues, { publish: () => void onPublish(), review: setReview });
  };
  const onFixIssue = (issue: PrePublishIssue) => {
    setReview(null);
    selectIssue(store, issue);
    // The AI layout has no inspector: the section is picked for the chat, and a phone shows it.
    if (compact && assistant) setCanvasSheetOpen(true);
    else if (compact) setInspectorOpen(true);
  };
  const reviewPageName = (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    return target ? nameOf(target.name, uiLocale) || target.slug : "";
  };

  // More › Fill missing translations: saves first, fills the drafts on the server from the
  // templates (free), offers AI for the rest when the host has it, then reloads the drafts.
  const [filling, setFilling] = useState(false);
  const [aiOffer, setAiOffer] = useState<(AiTranslateOffer & { fromTemplates: number; missing: number }) | null>(null);
  const [aiRunning, setAiRunning] = useState(false);
  // A moment to read the message, then the editor loads the filled drafts.
  const reloadSoon = () => window.setTimeout(() => window.location.reload(), 1500);
  const finishTemplatesOnly = (fromTemplates: number, missing: number) => {
    if (fromTemplates === 0) {
      toast.info(t(missing ? "fillTranslations.nothingFound" : "fillTranslations.nothingMissing", { missing }));
      return;
    }
    toast.success(t("fillTranslations.done", { count: fromTemplates, missing }));
    reloadSoon();
  };
  const onFillTranslations = adapter.fillTranslations
    ? async () => {
        setFilling(true);
        try {
          if (!(await flush())) {
            toast.error(t(store.getState().saveStatus === "conflict" ? "errors.versionConflict" : "errors.saveFirst"));
            return;
          }
          const result = await adapter.fillTranslations!();
          if (!result.success) {
            toast.error(t(`errors.${result.error}`));
            return;
          }
          const { filled, repaired, missing, untranslated = 0, ai } = result.data;
          if (untranslated > 0 && ai && adapter.translateWithAi) {
            setAiOffer({ untranslated, credits: ai.credits, cost: ai.cost, fromTemplates: filled + repaired, missing });
            return;
          }
          finishTemplatesOnly(filled + repaired, missing);
        } finally {
          setFilling(false);
        }
      }
    : undefined;
  const onSkipAi = () => {
    const offer = aiOffer;
    setAiOffer(null);
    if (offer) finishTemplatesOnly(offer.fromTemplates, offer.missing);
  };
  const onTranslateWithAi = async () => {
    const offer = aiOffer;
    if (!offer || !adapter.translateWithAi) return;
    setAiRunning(true);
    try {
      const result = await adapter.translateWithAi();
      setAiOffer(null);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        if (offer.fromTemplates > 0) reloadSoon();
        return;
      }
      const { translated, left, stoppedBy } = result.data;
      toast.success(
        [
          t("fillTranslations.aiDone", { templates: offer.fromTemplates, ai: translated, left }),
          ...(stoppedBy ? [t(`fillTranslations.stopped.${stoppedBy}`)] : []),
          t("fillTranslations.aiReview"),
        ].join(" "),
        { duration: 8000 },
      );
      if (offer.fromTemplates + translated > 0) reloadSoon();
    } finally {
      setAiRunning(false);
    }
  };

  // Version history (F-147f): restore writes the drafts on the server, then the editor reloads them.
  const history = versionHistory(adapter);
  const [historyOpen, setHistoryOpen] = useState(false);

  // The top bar's mode switch: everything is saved before the other editor opens. A full load, because the
  // router keeps the editor we leave as it was: coming back would show the draft from before the other's changes.
  const [switchingMode, setSwitchingMode] = useState(false);
  const onSwitchMode = async (href: string) => {
    if (switchingMode) return;
    setSwitchingMode(true);
    try {
      if (!(await flush())) {
        toast.error(t(store.getState().saveStatus === "conflict" ? "errors.versionConflict" : "errors.saveFirst"));
        return;
      }
      window.location.assign(href);
    } finally {
      setSwitchingMode(false);
    }
  };

  // Selecting an image opens Explore, so a photo can be dropped onto it right away
  // (not on small screens: the inspector sheet opens there instead; never in the AI layout, which has no panels).
  useEffect(
    () =>
      compact || assistant ? undefined : store.subscribe((state, prev) => {
        const { selection } = state;
        if (!selection || selection === prev.selection) return;
        const page = state.pages.find((p) => p.id === state.activePageId) ?? state.pages[0];
        if (!page) return;
        const instance = getInstance({ content: page.content, header: state.header, footer: state.footer }, refOf(selection));
        if (!isImageSelection(instance, selection) || !railEnabled("media", capabilities)) return;
        // Media › Explore (stock photos) when the host has it, else the store library (owner, F-74).
        if (state.rail !== "media") state.setRail("media");
        state.setMediaTab(capabilities.explore ? "explore" : "library");
        setPanelOpen(true);
      }),
    [store, capabilities, compact, assistant],
  );

  const toggleRail = (next: Rail) => {
    if (next === rail && panelOpen) setPanelOpen(false);
    else {
      store.getState().setRail(next);
      setPanelOpen(true);
      setInspectorOpen(false);
    }
  };

  // Phones (F-147h): a section picked in Layers opens its settings at once (one tap to edit).
  const editPicked = () => {
    setPanelOpen(false);
    setInspectorOpen(true);
  };
  // Phones (F-147h): the action bar's "Add section below" opens Add › Sections; a card added from
  // there goes right after the selected section (the panel inserts after the selection).
  const addBelow =
    railEnabled("add", capabilities) && !initial.readOnly
      ? () => {
          store.getState().setRail("add");
          store.getState().setAddTab("sections");
          setInspectorOpen(false);
          setPanelOpen(true);
        }
      : undefined;

  const panelBody = (
    <>
      {rail === "add" && (
        <AddPanel
          store={store}
          commands={panelCommands}
          uiLocale={uiLocale}
          preview={{ ctx: baseCtx, catalog, posts: catalog.posts, designSystem, defaultLocale, fontClassName: initial.fontClassName, counts }}
          templates={initial.templates}
          templateHost={{
            storeId: initial.storeId,
            store: profile,
            catalog,
            fontClassName: initial.fontClassName,
            defaultLocale,
            readOnly: initial.readOnly,
            flush,
          }}
        />
      )}
      {rail === "forms" && (
        <FormsPanel
          storeId={initial.storeId}
          readOnly={initial.readOnly}
          store={store}
          commands={panelCommands}
          forms={forms}
          onForms={setForms}
          preview={{ ctx: baseCtx, catalog, posts: catalog.posts, designSystem, defaultLocale, fontClassName: initial.fontClassName, counts }}
        />
      )}
      {rail === "layers" && <LayersPanel store={store} commands={panelCommands} uiLocale={uiLocale} onPicked={compact ? editPicked : undefined} />}
      {rail === "media" && (
        <MediaPanel store={store} storeId={initial.storeId} readOnly={initial.readOnly} category={initial.category} uiLocale={uiLocale} commands={panelCommands} />
      )}
      {rail === "pages" && (
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-1 pb-4">
          <PagesPanel store={store} uiLocale={uiLocale} />
        </div>
      )}
      {rail === "brand" && <BrandPanel store={store} storeId={initial.storeId} readOnly={initial.readOnly} />}
    </>
  );
  const sidebar = (
    <EditorSidebar
      store={store}
      commands={commands}
      storeId={initial.storeId}
      readOnly={initial.readOnly}
      catalog={catalog}
      uiLocale={uiLocale}
      translated={new Set(initial.locales).size > 1}
      hasLogo={Boolean(logoUrl)}
      onAddSection={railEnabled("add", capabilities) ? () => {
        store.getState().setRail("add");
        setPanelOpen(true);
        setInspectorOpen(false);
      } : undefined}
    />
  );
  const hasSelection = selection !== null;
  // Paste code (F-119e): the preview draws with the store's own look.
  const pasteSite = { store: profile, designSystem, defaultLocale, fontClassName: initial.fontClassName };

  const canvasMain = (
    <main className={cn("flex min-w-0 flex-1 flex-col", !assistant && "max-md:pb-[calc(62px+env(safe-area-inset-bottom))]")}>
      <DeviceBanner store={store} />
      {productPage && (
        <PreviewProductPicker
          products={catalog.products}
          current={previewProduct.productId ? { id: previewProduct.productId, title: previewProduct.product.title } : null}
          busy={previewProduct.busy}
          onPick={previewProduct.pick}
          uiLocale={uiLocale}
        />
      )}
      <div className="min-h-0 flex-1">
        <EditorCanvas
          ctx={ctx}
          sections={shown.sections}
          header={shown.header}
          footer={shown.footer}
          designSystem={designSystem}
          fontClassName={initial.fontClassName}
          defaultLocale={defaultLocale}
          device={device}
          store={store}
          commands={commands}
          uiLocale={uiLocale}
          onRequestImage={() => setImagePickerOpen(true)}
          onQuickInsert={(index) => setQuickInsert({ open: true, index })}
          onFrameKeyDown={onFrameKeyDown}
          translated={new Set(initial.locales).size > 1}
          bottomNavPages={bottomNavPages}
          readOnly={initial.readOnly}
          pickOnly={pickOnly}
        />
      </div>
    </main>
  );

  return (
    <CodeBlocksProvider store={store} readOnly={initial.readOnly} onOpen={() => compact && setPanelOpen(false)}>
    <div className={`store-editor-chrome flex h-dvh flex-col overflow-x-clip bg-background ${initial.fontClassName}`} style={themeVars as React.CSSProperties}>
      <EditorTopbar
        store={store}
        storeId={initial.storeId}
        storeUrl={initial.storeUrl}
        locales={initial.locales}
        uiLocale={uiLocale}
        saveStatus={saveStatus}
        onRetrySave={() => void flush()}
        previewEnabled={initial.previewEnabled}
        preview={preview}
        readOnly={initial.readOnly}
        publishing={publishing}
        isLive={isLive}
        hasChanges={hasChanges}
        onPublish={onPublishClick}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onShowHistory={history ? () => setHistoryOpen(true) : undefined}
        fillTranslations={onFillTranslations && { run: () => void onFillTranslations(), running: filling || aiRunning }}
        mode={assistant ? "ai" : "manual"}
        onSwitchMode={(href) => void onSwitchMode(href)}
        switchingMode={switchingMode}
      />
      {adapter.translateWithAi && (
        <AiTranslateDialog offer={aiOffer} running={aiRunning} onTranslate={() => void onTranslateWithAi()} onSkip={onSkipAi} />
      )}
      <PrePublishDialog
        open={review !== null}
        issues={review ?? []}
        onOpenChange={(open) => {
          if (!open) setReview(null);
        }}
        onPublishAnyway={() => {
          setReview(null);
          void onPublish();
        }}
        onFix={onFixIssue}
        pageName={reviewPageName}
      />
      {history && (
        <VersionHistoryDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          revisions={history}
          readOnly={initial.readOnly}
          beforeRestore={flush}
          onRestored={reloadSoon}
        />
      )}

      {saveStatus === "conflict" && (
        <div role="alert" className="flex items-center justify-between gap-3 bg-accent-soft px-4 py-2 text-sm text-accent-ink">
          {changedByAdmin ? (
            <span>
              <strong className="font-semibold">{t("adminUpdated.title")}</strong> {t("adminUpdated.body")}
            </span>
          ) : (
            t("conflict")
          )}
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            {changedByAdmin ? t("adminUpdated.reload") : t("reload")}
          </Button>
        </div>
      )}

      <CodePreviewProvider code={adapter.code} locale={locale} pageId={page.id} productId={productPage ? (previewProduct.productId ?? undefined) : undefined}>
      <EditorDndProvider store={store} commands={commands} readOnly={initial.readOnly}>
      <div className="relative flex min-h-0 flex-1">
        {assistant ? (
          <EditorAssistantHost
            store={store}
            uiLocale={uiLocale}
            readOnly={initial.readOnly}
            compact={compact}
            flush={flush}
            refreshData={forceRefreshData}
            showCanvas={showCanvas}
          >
            {(api) => (
              <EditorAssistantSplit
                dir={uiLocale === "en" ? "ltr" : "rtl"}
                compact={compact}
                assistant={assistant(api)}
                canvas={canvasMain}
                canvasOpen={canvasSheetOpen}
                onCanvasOpenChange={setCanvasSheetOpen}
                sheetClassName={initial.fontClassName}
                sheetStyle={themeVars as React.CSSProperties}
              />
            )}
          </EditorAssistantHost>
        ) : (
        <>
        <EditorRail store={store} panelOpen={panelOpen} onToggle={toggleRail} onShowShortcuts={() => setShortcutsOpen(true)} />
        {!compact && panelOpen && railEnabled(rail, capabilities) && (
          <aside
            aria-label={t(`rail.${rail}`)}
            className={cn(
              "flex shrink-0 flex-col border-e border-(--s-field) bg-(--s-surface) transition-[width] duration-200 ease-out max-lg:hidden motion-reduce:transition-none",
              // Narrower on laptops (1440px: 256px); below 1280px it floats over the canvas beside the rail (owner, F-74).
              libraryWide ? "w-[min(560px,calc(100vw-30rem))]" : "w-[280px] max-2xl:w-[256px] max-xl:w-[264px]",
              floatingPanel && "absolute inset-y-0 start-14 z-30 shadow-(--s-shadow-bar)",
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-3 pb-1">
              <h2 className="text-[15px] font-bold text-(--s-ink)">{t(`rail.${rail}`)}</h2>
              <button
                type="button"
                aria-label={t("closePanel")}
                onClick={() => setPanelOpen(false)}
                className="grid size-9 place-items-center rounded-[11px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink)"
              >
                <X className="size-[17px]" aria-hidden />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{panelBody}</div>
          </aside>
        )}
        {compact && (
          <EditorSheet open={panelSheetOpen} onOpenChange={setPanelOpen} height="h-[78dvh]" className={initial.fontClassName} style={themeVars as React.CSSProperties}>
            <div className="flex h-10 shrink-0 items-center px-4 pe-12">
              <SheetTitle className="text-[15px] font-bold text-(--s-ink)">{t(`rail.${rail}`)}</SheetTitle>
            </div>
            <div className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">{panelBody}</div>
          </EditorSheet>
        )}

        {canvasMain}

        {/* Small laptops: the inspector floats over the canvas while something is selected, so the page keeps its desktop width (F-74). */}
        {!compact && (!floatingPanel || hasSelection) && (
          <aside
            aria-label={t("sidebar.label")}
            className={cn(
              "z-20 hidden w-[300px] shrink-0 border-s border-(--s-field) bg-(--s-surface) max-2xl:w-[272px] max-xl:w-[264px] lg:block",
              floatingPanel && "absolute inset-y-0 end-0 z-30 shadow-(--s-shadow-bar)",
            )}
          >
            {sidebar}
          </aside>
        )}
        {compact && (
          // Not modal: the canvas above stays usable, and a tap there selects something else.
          <EditorSheet
            open={inspectorOpen && hasSelection}
            onOpenChange={setInspectorOpen}
            modal={false}
            height="h-[65dvh]"
            className={cn("[&_[data-sidebar-header]]:pe-12", initial.fontClassName)}
            style={themeVars as React.CSSProperties}
          >
            <SheetTitle className="sr-only">{t("sidebar.label")}</SheetTitle>
            <div className="min-h-0 flex-1">{sidebar}</div>
          </EditorSheet>
        )}
        {compact && hasSelection && !inspectorOpen && !panelSheetOpen && (
          <PhoneActionBar store={store} commands={commands} uiLocale={uiLocale} readOnly={initial.readOnly} onEdit={() => setInspectorOpen(true)} onAddBelow={addBelow} />
        )}
        </>
        )}
      </div>
      </EditorDndProvider>
      <CodeBlocksHost store={store} commands={commands} catalog={catalog} site={pasteSite} />
      </CodePreviewProvider>

      <QuickInsertDialog
        open={quickInsert.open}
        index={quickInsert.index}
        onOpenChange={(open) => setQuickInsert((prev) => ({ ...prev, open }))}
        commands={commands}
        uiLocale={uiLocale}
        productParts={productPage}
        library={libraryCards && adapter.buildLibrarySection ? { cards: libraryCards, build: adapter.buildLibrarySection, pageId: activePageId } : undefined}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <MediaPicker
        readOnly={initial.readOnly}
        hideTrigger
        open={imagePickerOpen}
        onOpenChange={setImagePickerOpen}
        onPick={(asset) => commands.applyImage(asset.url)}
      />
    </div>
    </CodeBlocksProvider>
  );
}

/** The host's preview link, or "unavailable" when it has none (the button is hidden then). */
const previewLinkOf = (adapter: EditorAdapter) => () =>
  adapter.previewLink ? adapter.previewLink() : Promise.resolve({ success: false as const, error: "previewUnavailable" as const });
