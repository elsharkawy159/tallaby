import * as rootParams from "next/root-params";
import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { LOCALE_COOKIE, isLocale, resolveLocale } from "./config";

// `params` is not destructured: `requestLocale` is a lazy getter that reads
// `headers()`, and this app never needs it.
export default getRequestConfig(async (params) => {
  // 1. An explicit `getTranslations({ locale })`.
  let resolved: string | undefined = params.locale;

  if (!isLocale(resolved)) {
    try {
      // 2. Pages and layouts: the internal `[locale]` segment the proxy
      //    rewrites to from the `locale` cookie. No request read, so the
      //    translated frame prerenders into each page's static shell.
      resolved = await rootParams.locale();
    } catch {
      // Not available in server actions and route handlers.
    }
  }

  // 3. Server actions and route handlers read the saved language, as before.
  const locale = isLocale(resolved)
    ? resolved
    : resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
