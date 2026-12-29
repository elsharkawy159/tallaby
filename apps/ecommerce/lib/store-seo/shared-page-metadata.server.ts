import type { Metadata } from "next";
import { generateStaticPageMetadata, type SeoLocale } from "@/lib/metadata";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import { getRequestStoreSubdomain, getStorefrontBySubdomain, storeCategoryLabel } from "@/lib/storefront.server";
import { buildStoreMetadata, storePageMetadata } from "./store-seo.lib";

/** The store of the request's host, ready for its metadata; null on tallaby.com. */
async function requestSeoStore() {
  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  return store ? withSeoLanguages(store) : null;
}

/**
 * What a store host says about itself on the pages it shares with tallaby.com
 * (checkout, sign-in, orders, account): the store's name, icon and share image.
 * Null on tallaby.com. No canonical: these pages are not the store's home.
 */
export async function requestStoreMetadata(locale: string): Promise<Metadata | null> {
  const store = await requestSeoStore();
  if (!store) return null;
  return { ...buildStoreMetadata(store, locale, { indexable: true, category: storeCategoryLabel(store, locale) }), alternates: null };
}

/**
 * A shared information page (cookies, payment). On a store host it is the
 * store's page: its title without "| Tallaby" (the layout adds the store's
 * name), and none of the description, which is about Tallaby.
 */
export async function sharedPageMetadata(page: { locale: string; path: string; title: string; description: string }): Promise<Metadata> {
  const store = await requestSeoStore();
  if (!store) return generateStaticPageMetadata({ ...page, locale: page.locale as SeoLocale });
  return storePageMetadata(store, page.locale, { paths: page.path, title: page.title.split(" | ")[0]!, noindex: true });
}
