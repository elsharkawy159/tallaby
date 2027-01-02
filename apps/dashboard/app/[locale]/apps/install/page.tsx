import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { LayoutGrid, Store } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { getLocale, getTranslations } from "next-intl/server";
import { appPaths, getAppBySlug, isBuiltInApp, localize } from "@workspace/apps";
import { getStoreApp } from "@workspace/lib/integrations";
import { storeHostname } from "@workspace/lib/storefront";
import { appsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { LanguageSwitcher } from "@/components/layout/language-switcher.client";
import { SellerAccessBlocked } from "@/components/layout/seller-access-blocked";
import { loadShellAccess } from "@/components/layout/shell.server";
import { EmptyState, SellerButton } from "@/components/seller-ui";
import { Link, redirect } from "@/i18n/navigation";
import { withQuery } from "@/lib/auth/after-signup.lib";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { SignupPixelData } from "../../(main)/_components/signup-pixel.data";
import { loadAppCenterPage } from "../../(main)/stores/[storeId]/apps/app-center.data";
import { appHomeHref } from "../../(main)/stores/[storeId]/apps/app-home.lib";
import { appPrimaryAction, appState } from "../../(main)/stores/[storeId]/apps/app-center.lib";
import { AppLogo } from "../../(main)/stores/[storeId]/apps/app-logo";
import { InstallApp } from "./install-app.client";
import { installLinkPath, installOffer, preselectedInstallStore } from "./install-app.lib";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("installApp");
  return { title: t("metaTitle"), robots: { index: false } };
}

/**
 * The pop-up apps.tallaby.com's "Install" opens (ROADMAP.md F-124): the seller
 * picks one of their stores and confirms. Outside (main), so it has no sidebar
 * and fits a small window. Opening it changes nothing: the buttons use the App
 * Center's own actions, which check the store, the app and the price again.
 * The shell is the pop-up's frame with a skeleton; the session check, its
 * redirects and the store list stream in.
 */
export default function InstallAppPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense
      fallback={
        <Frame>
          <div className="flex flex-col gap-4">
            <Skeleton className="size-14 rounded-[18px]" />
            <Skeleton className="h-7 w-48 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="h-40 w-full rounded-[24px]" />
            <Skeleton className="h-[52px] w-full rounded-full" />
          </div>
        </Frame>
      }
    >
      <InstallAppContent searchParams={searchParams} />
    </Suspense>
  );
}

async function InstallAppContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ app: slug, welcome, signup }, locale, { user, access }] = await Promise.all([searchParams, getLocale(), loadShellAccess()]);
  const link = installLinkPath({ app: slug });

  if (!user) return redirect({ href: withQuery("/login", { next: link ?? undefined }), locale });
  if (!access.allowed) {
    if (access.reason === "no_seller") return redirect({ href: withQuery("/signup", { next: link ?? undefined }), locale });
    return <SellerAccessBlocked access={access} />;
  }

  const t = await getTranslations("installApp");
  const siteHref = `${appsOrigin()}${locale === "en" ? "/en" : ""}`;
  const manifest = link ? getAppBySlug(String(slug)) : null;
  if (!manifest) {
    return (
      <Frame>
        <EmptyState icon={LayoutGrid} title={t("unknown.title")} description={t("unknown.body")} action={<SellerButton asChild><a href={`${siteHref}/all`}>{t("unknown.action")}</a></SellerButton>} />
      </Frame>
    );
  }

  const { stores } = await getSellerStores();
  if (stores.length === 0) {
    return (
      <Frame>
        <EmptyState icon={Store} title={t("noStore.title")} description={t("noStore.body")} action={<SellerButton asChild><Link href="/stores?create=1">{t("noStore.action")}</Link></SellerButton>} />
      </Frame>
    );
  }

  // Each store's own state, the same the App Center shows (rule 5: the seller's stores, checked again by loadAppCenterPage).
  const options = await Promise.all(
    stores.map(async (store) => {
      const { state, readOnly } = await loadAppCenterPage(store.id);
      const current = appState(getStoreApp(manifest.id)!, state);
      return {
        id: store.id,
        name: store.name,
        host: storeHostname(store.subdomain),
        writable: !readOnly,
        offer: installOffer(appPrimaryAction(manifest, current), { installMode: manifest.installMode, builtIn: isBuiltInApp(manifest), connected: current.connected }),
        freeWithPro: current.freeWithPro,
        settingsHref: appHomeHref(store.id, manifest) ?? (manifest.settingsRoute ? appPaths.settings(store.id, manifest) : null),
      };
    }),
  );

  return (
    <Frame>
        <InstallApp
          // Another app's link starts over.
          key={manifest.id}
          app={{
            id: manifest.id,
            name: localize(manifest.name, locale),
            vendor: localize(manifest.vendor, locale),
            summary: localize(manifest.summary, locale),
            surfaces: [...manifest.surfaces],
          }}
          logo={<AppLogo app={manifest.id} className="size-14 rounded-[18px]" />}
          siteHref={`${siteHref}/${manifest.slug}`}
          stores={options}
          initialStoreId={preselectedInstallStore(options)}
        />
      {/* A new seller can land here from signup (?welcome=1&signup=…), not on home. */}
      {welcome === "1" && signup && (
        <Suspense fallback={null}>
          <SignupPixelData signup={signup} />
        </Suspense>
      )}
    </Frame>
  );
}

/** `seller-shell` switches the dashboard's design system on, as on /login; its wash is off, so the sticky button sits on a plain colour. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="seller-shell flex min-h-dvh flex-col items-center bg-background! px-5 py-4 before:hidden!">
      <div className="flex w-full max-w-[480px] items-center justify-between gap-3">
        <Link href="/" className="inline-flex shrink-0 items-center">
          <Image src="/logo-word.png" alt="Tallaby" width={104} height={26} priority className="h-[26px] w-auto dark:brightness-0 dark:invert" />
        </Link>
        <LanguageSwitcher compact />
      </div>
      <main className="flex w-full max-w-[480px] flex-1 flex-col pt-6">{children}</main>
    </div>
  );
}
