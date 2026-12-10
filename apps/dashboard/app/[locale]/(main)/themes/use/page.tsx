import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LayoutTemplate, Store } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { listStoreTemplates, templateEditionId } from "@workspace/lib/store-sites/server";
import { effectiveStoreNiche } from "@workspace/lib/stores/niche";
import { getStore } from "@workspace/lib/stores/server";
import { storeHostname } from "@workspace/lib/storefront";
import { findIndustry } from "@/lib/stores/industries.lib";
import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { EmptyState, PageContainer, SellerButton, SellerCard } from "@/components/seller-ui";
import { Link, redirect } from "@/i18n/navigation";
import { withQuery } from "@/lib/auth/after-signup.lib";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { loadCachedTemplateCards } from "@/lib/store-templates.data";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { SignupPixelData } from "../../_components/signup-pixel.data";
import { PageSkeleton } from "../../_components/page.skeletons";
import { storeFontVariables } from "../../stores/[storeId]/website/_components/store-fonts";
import { UseTheme } from "./use-theme.client";
import { isWritableStore, preselectedStoreId, themeLinkPath } from "./use-theme.lib";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("useTheme");
  return { title: t("title"), robots: { index: false } };
}

/**
 * "Use this theme" (ROADMAP.md F-122c): themes.tallaby.com links here with a
 * theme. The seller picks one of their stores and confirms; the gallery's
 * `applyTemplate` action does the rest and checks everything again. Opening
 * the page changes nothing.
 */
export default function UseThemePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PageSkeleton narrow />}>
      <UseThemeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function UseThemeContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { theme: key, edition, welcome, signup } = await searchParams;
  const link = themeLinkPath({ theme: key, edition });

  const seller = await requireSeller().catch((error: unknown) => {
    if (isAccessError(error)) return error;
    throw error;
  });
  if (isAccessError(seller)) {
    // A pending or suspended account: the layout's gate covers the page.
    if (seller.code === "seller_blocked") return null;
    const path = seller.code === "no_seller" ? "/signup" : "/login";
    return redirect({ href: withQuery(path, { next: link ?? undefined }), locale: await getLocale() });
  }
  if (!storeBuilderEnabled(seller.sellerId)) notFound();

  const [t, locale, { stores }, cards] = await Promise.all([getTranslations("useTheme"), getLocale(), getSellerStores(), loadCachedTemplateCards()]);
  const theme = link ? cards.find((card) => card.key === key && !card.isPremium) : undefined;
  if (!theme) {
    return (
      <Message
        icon={LayoutTemplate}
        title={t("unavailable.title")}
        body={t("unavailable.body")}
        action={<a href={`${themesOrigin()}${locale === "en" ? "/en" : ""}/themes`}>{t("unavailable.action")}</a>}
      />
    );
  }

  const writable = stores.filter(isWritableStore);
  if (writable.length === 0) {
    const state = stores.length === 0 ? "noStore" : "noWritableStore";
    return (
      <Message
        icon={Store}
        title={t(`${state}.title`)}
        body={t(`${state}.body`)}
        action={<Link href={state === "noStore" ? "/stores?create=1" : "/stores"}>{t(`${state}.action`)}</Link>}
      />
    );
  }

  // Which store has no theme yet only matters when there is a choice.
  const chosen = await Promise.all(
    writable.map(async (store) =>
      writable.length === 1 ? false : ((await listStoreTemplates(seller.sellerId, store.id, undefined, loadCachedTemplateCards))?.templateChosen ?? true),
    ),
  );
  // The niche edition each store gets: the link's when the theme offers it, else the store's own niche
  // when the theme offers it (owner, 2026-12-08; F-139), else the theme's own content. Worked out here, per store.
  const linkEdition = templateEditionId(theme.key, edition);
  const editions = Object.fromEntries(
    await Promise.all(
      writable.map(async (store) => {
        if (linkEdition) return [store.id, linkEdition] as const;
        const row = await getStore(seller.sellerId, store.id);
        const niche = row ? effectiveStoreNiche(row, findIndustry({ en: row.storeCategory, ar: row.storeCategoryAr })?.id ?? null) : null;
        return [store.id, templateEditionId(theme.key, niche)] as const;
      }),
    ),
  ) as Record<string, string | null>;
  const name = (locale === "en" ? theme.name.en : theme.name.ar) || theme.name.ar || theme.name.en || theme.key;
  const description = (locale === "en" ? theme.description.en : theme.description.ar) || theme.description.ar || theme.description.en || "";

  return (
    <PageContainer narrow>
      <UseTheme
        // Another theme's link starts over.
        key={link}
        theme={{ key: theme.key, name, description, preview: theme.preview ?? null, thumbnailUrl: theme.thumbnailUrl }}
        // Per store: a niche edition the theme offers, else its own content.
        editions={editions}
        stores={stores.map((store) => ({
          id: store.id,
          name: store.name,
          host: storeHostname(store.subdomain),
          siteStatus: store.siteStatus === "published" || store.siteStatus === "unpublished" ? store.siteStatus : "draft",
          writable: isWritableStore(store),
        }))}
        initialStoreId={preselectedStoreId(writable.map((store, index) => ({ id: store.id, status: store.status, templateChosen: chosen[index]! })))}
        previewStoreId={writable[0]!.id}
        fontClassName={storeFontVariables}
      />
      {/* A new seller lands here from signup (?welcome=1&signup=…), not on home. */}
      {welcome === "1" && signup && (
        <Suspense fallback={null}>
          <SignupPixelData signup={signup} />
        </Suspense>
      )}
    </PageContainer>
  );
}

function Message({ icon, title, body, action }: { icon: React.ComponentProps<typeof EmptyState>["icon"]; title: string; body: string; action: React.ReactElement }) {
  return (
    <PageContainer narrow>
      <SellerCard>
        <EmptyState icon={icon} title={title} description={body} action={<SellerButton asChild>{action}</SellerButton>} />
      </SellerCard>
    </PageContainer>
  );
}
