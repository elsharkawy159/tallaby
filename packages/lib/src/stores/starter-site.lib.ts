/**
 * The pure part of a new store's starting site (`starter-site.server.ts`):
 * the default template fitted to the store like "Use template" does
 * (`prepareTemplateForStore`): its forms bound to the store's own, the store's
 * name in the header and footer, and an English-default store's texts in
 * English first. Since Tallaby Classic v11 its page sections are Liquid (their
 * text settings hold both languages, so nothing is swapped in them; the
 * `form` settings get the store's form ids) and its header and footer are
 * element trees. Pure, no database.
 */
import { validateSiteConfig, type SiteConfig } from "@workspace/store-sections";
import { prepareTemplateForStore } from "@workspace/store-sections/templates";

export type StarterLocale = "ar" | "en";

/** The language a new store's site starts in: English for an English-default store, else Arabic. */
export const starterLocale = (defaultLocale: string): StarterLocale => (defaultLocale === "en" ? "en" : "ar");

/** The starter config (`templateStarter`) fitted to the store; null when the result does not validate. */
export function fitStarterSite(config: SiteConfig, store: { name: string; defaultLocale: string }, formIds: Readonly<Record<string, string>>): SiteConfig | null {
  const fitted = validateSiteConfig(prepareTemplateForStore(config, { defaultLocale: starterLocale(store.defaultLocale), storeName: store.name, formIds: { ...formIds } }));
  return fitted.success ? fitted.data : null;
}
