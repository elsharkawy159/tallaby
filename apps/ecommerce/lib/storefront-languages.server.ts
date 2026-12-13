import { readyStorefrontUiLanguages } from "@workspace/lib/i18n/storefront-ui/server";
import { hasExtraStoreLanguage, storeLocalesOf } from "@/lib/storefront-routing";

/**
 * The languages a store's language switcher offers: the ones the proxy
 * routes. A store with Arabic/English only gets its list as before (no
 * lookup); another language (ROADMAP.md F-144a) is offered only once its
 * shared UI words are ready, since its prefix redirects until then.
 */
export async function storeSwitcherLanguages(store: {
  defaultLocale?: string | null;
  supportedLocales?: readonly string[] | null;
}): Promise<string[]> {
  const listed = [...new Set(store.supportedLocales ?? [])];
  if (!hasExtraStoreLanguage(store)) return listed;
  const ready = await readyStorefrontUiLanguages().catch((error: unknown) => {
    console.error("Ready store languages lookup failed:", error);
    return [];
  });
  return [...storeLocalesOf(store, new Set(ready)).supportedLocales];
}
