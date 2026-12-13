import { db, eq, storeDesignSystems } from "@workspace/db";
import { parseStoreCurrency } from "@workspace/lib";
import { parseStoreSeo, readStoreSocialLinks } from "@workspace/lib/stores";
import { getStore } from "@workspace/lib/stores/server";
import { isStoreLanguage } from "@workspace/lib/i18n/store-languages";
import { designSystemSchema } from "@workspace/store-sections";
import { SOCIAL_PLATFORM_KEYS } from "@workspace/store-sections/social";
import type { SiteSettingsInitial, SocialRow } from "./site-settings.dto";

/**
 * The Website settings form's starting values. `sellerId` comes from the
 * store row the page already read from the database (getStoreForAdmin), never
 * from the client; null when the store is gone.
 */
export async function loadSiteSettings(sellerId: string, storeId: string): Promise<SiteSettingsInitial | null> {
  const [store, [design]] = await Promise.all([
    getStore(sellerId, storeId),
    db
      .select({
        colors: storeDesignSystems.colors,
        typography: storeDesignSystems.typography,
        spacing: storeDesignSystems.spacing,
        motion: storeDesignSystems.motion,
        version: storeDesignSystems.version,
      })
      .from(storeDesignSystems)
      .where(eq(storeDesignSystems.storeId, storeId))
      .limit(1),
  ]);
  if (!store) return null;

  const contact = (store.contact ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  // Every registry language of the store (F-144a), so a save never drops an extra one.
  const locales = [...new Set(store.supportedLocales.filter(isStoreLanguage))];
  const currency = parseStoreCurrency(store.settings);

  // Every platform gets a row: linked ones first in their saved order, then the rest.
  const linked = readStoreSocialLinks(store.contact);
  const social: SocialRow[] = [
    ...linked.map((link) => ({ platform: link.platform, value: link.value, enabled: link.enabled })),
    ...SOCIAL_PLATFORM_KEYS.filter((key) => !linked.some((link) => link.platform === key)).map((platform) => ({
      platform,
      value: "",
      enabled: true,
    })),
  ];

  const seo = parseStoreSeo(store.seo);
  // A null motion (0162: defaults) is left out, as in packages/lib store-sites.
  const parsed = designSystemSchema.safeParse(
    design ? { colors: design.colors, typography: design.typography, spacing: design.spacing, ...(design.motion != null && { motion: design.motion }) } : {},
  );
  const ds = parsed.success ? parsed.data : { colors: {}, typography: {}, spacing: {} };

  return {
    details: {
      name: store.name,
      description: store.description ?? "",
      storeCategory: store.storeCategory ?? "",
      storeCategoryAr: store.storeCategoryAr ?? "",
      logoUrl: store.logoUrl ?? "",
      faviconUrl: store.faviconUrl ?? "",
      bannerUrl: store.bannerUrl ?? "",
      phone: text(contact.phone),
      whatsapp: text(contact.whatsapp),
      email: text(contact.email),
      defaultLocale: store.defaultLocale === "en" ? "en" : "ar",
      supportedLocales: locales.length ? locales : ["ar", "en"],
      currency: currency.currency,
      currencyLabel: currency.label,
    },
    social,
    seo: {
      titleTemplate: seo.titleTemplate ?? "",
      description: seo.description ?? "",
      shareImageUrl: seo.shareImageUrl ?? "",
      indexing: seo.indexing,
      googleSiteVerification: seo.googleSiteVerification ?? "",
    },
    // Motion rides along untouched (saveStoreDesignSystem replaces the whole design system).
    design: { value: { colors: ds.colors, typography: ds.typography, spacing: ds.spacing, ...(ds.motion && { motion: ds.motion }) }, version: design?.version ?? 0 },
  };
}
