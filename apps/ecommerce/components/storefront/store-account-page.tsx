import type { ReactNode } from "react";
import { CodeActions } from "@/app/[locale]/(shop)/storefront/[subdomain]/_components/code-actions.client";
import { StoreTemplatePage } from "@/app/[locale]/(shop)/storefront/[subdomain]/_components/store-site";
import { isStoreOfflineForRequest } from "@/lib/store-site/offline.server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { getRequestStoreSubdomain, getStorefrontBySubdomain } from "@/lib/storefront.server";

/**
 * The sign-in and account pages of a store's website, with the theme's
 * sections above and below them (theme files, F-148). `children` is the page
 * itself, drawn outside the theme's code; alone where there is no such theme
 * page: tallaby.com, a store without theme files, an offline store.
 */
export async function StoreAccountPage({ kind, path, title, locale, children }: { kind: "login" | "account"; path: string; title: string; locale: string; children: ReactNode }) {
  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  if (!store || (await isStoreOfflineForRequest(store))) return children;
  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const themed = await StoreTemplatePage({ store, site, locale, kind, path, part: children, info: { title } });
  if (!themed) return children;
  // The shell of shared pages leaves out what makes the buttons of theme code work: only these two draw any.
  return (
    <>
      {themed}
      <CodeActions />
    </>
  );
}
