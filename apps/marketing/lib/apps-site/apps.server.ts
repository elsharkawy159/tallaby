import { cache } from "react";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { appList } from "./apps-catalog";

/**
 * Every app in one language. Tallaby Pay's Admin switch is the only thing on
 * apps.tallaby.com that changes without a deploy: it is kept 10 minutes
 * (`tenMinutes`, the pages' old `revalidate = 600`), so the pages stay static.
 */
export const getApps = cache(async (locale: string) => appList(locale, { tallabyPayLive: (await getTallabyPayFacts("tenMinutes"))?.live === true }));
