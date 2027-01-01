import * as rootParams from "next/root-params";
import { cookies } from "next/headers";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { LOCALE_COOKIE, resolveLocale, routing } from "./routing";

// `params` isn't destructured: `requestLocale` reads headers(), so it is only touched when needed.
export default getRequestConfig(async (params) => {
  let locale = params.locale;
  if (!locale) {
    try {
      locale = await rootParams.locale();
    } catch {
      // Server actions and route handlers have no [locale] segment.
    }
  }
  locale ??= await params.requestLocale;
  const resolved = hasLocale(routing.locales, locale) ? locale : resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return { locale: resolved, messages: (await import(`../messages/site/${resolved}.json`)).default };
});
