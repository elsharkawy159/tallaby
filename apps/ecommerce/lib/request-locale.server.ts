import { getLocale } from "next-intl/server";
import { appLocaleFor, type AppLocale } from "@workspace/lib/i18n/store-languages";

/**
 * The request's Tallaby app language, Arabic or English (ROADMAP.md F-144a).
 * On a page in another store language `getLocale()` is that language ("fr");
 * anything written to a row with an ar/en column, an order snapshot, an email,
 * a WhatsApp message or a payment page takes this instead: Arabic for Arabic,
 * English for every other language.
 */
export async function getAppLocale(): Promise<AppLocale> {
  return appLocaleFor(await getLocale());
}
