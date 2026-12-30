import { readStoreAddress } from "@workspace/lib/stores/address";
import { formatStoreAddress } from "@workspace/lib/stores/address-text";
import { Suspense } from "react";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { storeProfilePaymentMethods } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { parseStoreCurrency } from "@workspace/lib";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getStoreForEditor } from "@workspace/lib/store-sites/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import { parseStoreLoadingScreen } from "@workspace/lib/stores/loading-screen";
import { parseStoreTopLoader } from "@workspace/lib/stores/top-loader";
import { readStoreBrandColor } from "./top-loader.query";
import { storeUrl } from "@workspace/lib/storefront";
import { chromeFilesOf } from "@workspace/store-sections/config";
import { contentWithThemeFiles, designSystemSchema, sectionInstanceSchema, type SectionInstance } from "@workspace/store-sections";
import { getDesign } from "@workspace/store-sections/render";
import { PageContainer } from "@/components/seller-ui";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { loadEditorCatalog } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor.data";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { SiteOfflineNote } from "../_components/site-offline-note";
import { storeFontVariables } from "../_components/store-fonts";
import { DesignSystemEditor } from "./design.client";
import { TopLoaderSettings } from "./top-loader.client";
import { findHeroBanners, heroBannerSrcs } from "@workspace/store-sections/hero-banners";
import { parseStoreHeroBanners } from "@workspace/lib/stores/hero-banners";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("websiteDesign");
  return { title: t("title") };
}

/**
 * Website › Design system (PLAN.md P4-13, §7.3). Colors, typography and
 * buttons are the store's design-system DRAFT (live on Publish), saved with
 * the editor's `saveDesignSystem` (optimistic version). Logo and favicon
 * are store fields and apply at once, like Store settings › General. The
 * banner list is the home page hero's photos (`@workspace/store-sections/hero-banners`):
 * saved on the store (`stores.settings.heroBanners`, live on the home hero at
 * once, "Design always wins", owner 2026-12-02) and copied to the home page
 * draft so the editor matches; its first photo is also the store's banner.
 * The loading screen (F-96) and the top loader are `stores.settings.loadingScreen` and `.topLoader`, saved at once.
 */
export default function WebsiteDesignPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<><PageHeaderSkeleton /><Skeleton className="h-[640px] rounded-(--s-r-card)" /></>}>
        <WebsiteDesignPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function WebsiteDesignPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const [editor, catalog, brandColor] = await Promise.all([
    getStoreForEditor(store.sellerId, store.id),
    // What the storefront shows (productInStore, scope shown), as the editor canvas does.
    loadEditorCatalog(store.sellerId, { storeId: store.id, catalogSplit: await isSwitchOn("stores_catalog_split") }),
    readStoreBrandColor(store),
  ]);
  if (!editor) notFound();

  const parsed = designSystemSchema.safeParse(editor.designSystem);
  // The preview draws the store's own draft home page, header and footer.
  const home = editor.pages.find((page) => page.isHome) ?? editor.pages[0];
  const homeContent = contentWithThemeFiles((home?.draftContent ?? { sections: [] }) as { sections: SectionInstance[] }, editor.theme);
  const homeSections = (homeContent.sections ?? [])
    .map((section) => sectionInstanceSchema.safeParse(section))
    .flatMap((result) => (result.success ? [result.data as SectionInstance] : []));
  const header = sectionInstanceSchema.safeParse(editor.store.sharedHeader);
  const footer = sectionInstanceSchema.safeParse(editor.store.sharedFooter);
  const contact = (store.contact ?? {}) as { phone?: string; email?: string };
  // The banner list edits the home page hero's photos (only when it has some).
  const hero = findHeroBanners(homeSections, (designId) => {
    const design = getDesign(designId);
    return Boolean(design && design.category !== "hero");
  });

  return (
    <>
      <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />
      <DesignSystemEditor
        storeId={store.id}
        readOnly={store.status !== "active"}
        initial={{
          designSystem: parsed.success ? parsed.data : { colors: {}, typography: {}, spacing: {} },
          version: editor.designSystem.version,
          brand: { logoUrl: store.logoUrl ?? "", faviconUrl: store.faviconUrl ?? "", bannerUrl: store.bannerUrl ?? "" },
          loadingScreen: parseStoreLoadingScreen(store.settings),
        }}
        topLoader={<TopLoaderSettings storeId={store.id} brandColor={brandColor} initial={parseStoreTopLoader(store.settings)} readOnly={store.status !== "active"} />}
        store={{
          name: store.name,
          description: store.description,
          logoUrl: store.logoUrl,
          bannerUrl: store.bannerUrl,
          url: storeUrl(store.subdomain),
          contact: { phone: contact.phone ?? null, email: contact.email ?? null, address: formatStoreAddress(readStoreAddress(store.contact), store.defaultLocale) },
          social: publicStoreSocialLinks(store.contact),
          paymentMethods: storeProfilePaymentMethods(store.settings, await getStorefrontGateway(store.id, store.sellerId).catch(() => null)),
          currency: parseStoreCurrency(store.settings).currency,
          policies: [],
        }}
        defaultLocale={store.defaultLocale === "en" ? "en" : "ar"}
        catalog={catalog}
        preview={{
          sections: homeSections,
          header: header.success ? header.data : null,
          footer: footer.success ? footer.data : null,
          theme: chromeFilesOf(editor.theme),
        }}
        heroBanners={
          hero && home
            ? {
                hero,
                // "Design always wins": the saved banners when set (shaped to this hero), else the hero's photos.
                banners: heroBannerSrcs(hero, parseStoreHeroBanners(store.settings) ?? hero.srcs),
                pageId: home.id,
                version: home.draftVersion,
                content: homeContent,
              }
            : null
        }
        fontClassName={storeFontVariables}
        translated={new Set(store.supportedLocales).size > 1}
      />
    </>
  );
}
