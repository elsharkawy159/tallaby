import { parseStoreCurrency } from "@workspace/lib";
import { storeProfilePaymentMethods } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { storePreviewSecret } from "@workspace/lib/store-sites/preview";
import { getStorePreviewProduct } from "@workspace/lib/store-sites/preview-product";
import { getStoreForEditor, getStoreSiteStatus, getStoreTemplateLibraryKeys, listStoreTemplates } from "@workspace/lib/store-sites/server";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import { parseStoreHeroBanners } from "@workspace/lib/stores/hero-banners";
import type { StoreRow } from "@workspace/lib/stores/server";
import type { EditorInitial } from "@workspace/store-editor/editor.client";
import { findIndustry, templatesForIndustry } from "@workspace/store-editor/lib/industries.lib";
import { designSystemSchema, preferTemplatePresets, sectionInstanceSchema, type SiteLocale } from "@workspace/store-sections";
import { getLibraryEntry, libraryCards } from "@workspace/store-sections/liquid-library";
import { withStoreHeroBanners } from "@workspace/store-sections/render";
import { storeFontVariables } from "@/app/[locale]/(main)/stores/[storeId]/website/_components/store-fonts";
import { toTemplateCardViews } from "@/app/[locale]/(main)/stores/[storeId]/website/templates/templates.lib";
import { loadCachedTemplateCards, loadCachedTemplateConfig } from "@/lib/store-templates.data";
import { DRAG_DROP_AI_AVAILABLE } from "../editor-entry.lib";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { loadEditorSnapshot } from "./editor.data";
import { loadLibraryPresets } from "./library.data";

const asLocale = (value: unknown): SiteLocale => (value === "en" ? "en" : "ar");

type PageContent = EditorInitial["pages"][number]["content"];

/**
 * The home draft with the Store banner saved on Website › Design in its hero
 * ("Design always wins", owner 2026-12-02), so the editor shows what the
 * storefront shows. Same object when nothing changes (no banners saved, no
 * hero with photos, or already the same); the draft row is not written here.
 */
const withDesignBanners = (content: PageContent, banners: readonly string[] | null): PageContent => {
  if (!banners || !Array.isArray(content.sections)) return content;
  const sections = withStoreHeroBanners(content.sections, banners);
  return sections === content.sections ? content : { ...content, sections: [...sections] };
};

export type EditorInitialLoad = {
  initial: EditorInitial;
  /** Code sections (F-101e): the editor offers them only while the platform switch is on. */
  codeSections: boolean;
  /** Paste code and My Blocks (F-119): needs the `code_blocks` switch and `code_sections`. */
  codeBlocks: boolean;
  /** The editor AI agent (F-83c): shown only while its platform switch is on. */
  editorAgent: boolean;
  /** The Liquid section library (F-146b): Add › Sections lists only Liquid entries; needs `codeSections` and `codeBlocks`. */
  liquidLibrary: boolean;
};

/**
 * Everything the website editor opens with, for the manual editor
 * (`editor/page.tsx`) and the AI layout (`editor/ai/page.tsx`). `store` is the
 * row the page already checked against the session seller (`loadStorePage`);
 * every read here is scoped to that seller and store again. Null when the
 * store has no site to edit. Never cached (drafts).
 */
export async function loadEditorInitial(store: StoreRow): Promise<EditorInitialLoad | null> {
  const [editor, status, catalog, gallery, presets, customDomain, previewProduct, codeSections, editorAgent, codeBlocks, liquidLibrarySwitch] = await Promise.all([
    getStoreForEditor(store.sellerId, store.id),
    getStoreSiteStatus(store.sellerId, store.id),
    loadEditorSnapshot(store.sellerId, store.id),
    listStoreTemplates(store.sellerId, store.id, undefined, loadCachedTemplateCards),
    loadLibraryPresets(),
    findActiveCustomDomainForSubdomain(store.subdomain),
    // The product page canvas's product: the newest the store shows (uncached, store-checked).
    getStorePreviewProduct(store.sellerId, store.id, undefined, { locale: asLocale(store.defaultLocale) }).catch(() => null),
    // Code sections (F-101e): the editor offers them only while the platform switch is on.
    isSwitchOn("code_sections").catch(() => false),
    // The editor AI agent (F-83c): the sidebar chat shows only while its platform switch is on.
    DRAG_DROP_AI_AVAILABLE && isSwitchOn("editor_agent").catch(() => false),
    // Paste code and My Blocks (F-119).
    isSwitchOn("code_blocks").catch(() => false),
    // The Liquid section library (F-146b).
    isSwitchOn("liquid_library").catch(() => false),
  ]);
  const liquidLibrary = codeSections && codeBlocks && liquidLibrarySwitch;
  // The store's live address: its active custom domain, else its subdomain.
  const liveUrl = storeUrl(store.subdomain, customDomain);
  if (!editor) return null;
  // Add › Sections lists the designs of the store's template first in each category.
  const templateKeys = await getStoreTemplateLibraryKeys(store.sellerId, store.id, gallery?.currentKey ?? "", undefined, loadCachedTemplateConfig).catch(() => []);
  // Add › Templates lists the store's industry only (owner request 2026-10-29).
  const storeCategory = { en: store.storeCategory, ar: store.storeCategoryAr };
  const industry = findIndustry(storeCategory);
  // No "current" template until the seller picks one (the new-store Classic drafts are a placeholder).
  const templatesCurrentKey = gallery?.templateChosen ? gallery.currentKey : "";
  // The last added or updated first (owner, 2026-12-08: always sort the themes by most updated).
  const templateItems = toTemplateCardViews(gallery?.templates ?? []);

  const header = sectionInstanceSchema.safeParse(editor.store.sharedHeader);
  const footer = sectionInstanceSchema.safeParse(editor.store.sharedFooter);
  const designSystem = designSystemSchema.safeParse(editor.designSystem);
  const contact = (store.contact ?? {}) as { phone?: string; email?: string; whatsapp?: string };
  const locales = (editor.store.supportedLocales ?? ["ar", "en"]).map(asLocale);
  // Website › Design banners win (owner, 2026-12-02): the home hero opens with them, as the storefront shows it.
  const heroBanners = parseStoreHeroBanners(store.settings);

  const initial: EditorInitial = {
    storeId: store.id,
    storeUrl: liveUrl,
    readOnly: store.status !== "active",
    store: {
      name: store.name,
      description: store.description,
      logoUrl: store.logoUrl,
      bannerUrl: store.bannerUrl,
      url: liveUrl,
      // WhatsApp is its own store setting; sections fall back to the phone number themselves.
      contact: { phone: contact.phone ?? null, email: contact.email ?? null, whatsapp: contact.whatsapp ?? null },
      social: publicStoreSocialLinks(store.contact),
      paymentMethods: storeProfilePaymentMethods(store.settings, await getStorefrontGateway(store.id, store.sellerId).catch(() => null)),
      currency: parseStoreCurrency(store.settings).currency,
      policies: [],
    },
    pages: editor.pages.map((page) => ({
      id: page.id,
      slug: page.slug,
      isHome: page.isHome,
      ...(page.kind === "product" && { kind: "product" as const }),
      name: (page.name ?? {}) as { ar?: string; en?: string },
      seo: (page.seo ?? {}) as Record<string, unknown>,
      showInNav: page.showInNav,
      content: page.isHome
        ? withDesignBanners((page.draftContent as EditorInitial["pages"][number]["content"]) ?? { sections: [] }, heroBanners)
        : ((page.draftContent as EditorInitial["pages"][number]["content"]) ?? { sections: [] }),
      version: page.draftVersion,
    })),
    header: header.success ? header.data : null,
    footer: footer.success ? footer.data : null,
    designSystem: designSystem.success ? designSystem.data : { colors: {}, typography: {}, spacing: {} },
    designVersion: editor.designSystem.version,
    chromeVersion: editor.store.chromeVersion,
    defaultLocale: asLocale(editor.store.defaultLocale),
    locales: [...new Set(locales)],
    catalog,
    catalogMode: store.catalogMode ?? "all",
    isLive: Boolean(status?.isLive),
    hasUnpublishedChanges: status?.hasUnpublishedChanges ?? true,
    previewEnabled: storePreviewSecret() !== null,
    templates: { currentKey: templatesCurrentKey, items: templatesForIndustry(templateItems, industry?.id, templatesCurrentKey) },
    fontClassName: storeFontVariables,
    category: { en: store.storeCategory ?? null, ar: store.storeCategoryAr ?? null },
    presets: presets && preferTemplatePresets(presets, templateKeys),
    // Add › Sections lists only these cards (no kit code: the server builds a section from its id),
    // with each entry's search words, so the panel finds what the AI finds.
    ...(liquidLibrary && { liquidLibrary: libraryCards().map((card) => ({ ...card, keywords: getLibraryEntry(card.id)?.keywords ?? [] })) }),
    previewProduct,
  };

  return { initial, codeSections, codeBlocks: codeSections && codeBlocks, editorAgent, liquidLibrary };
}
