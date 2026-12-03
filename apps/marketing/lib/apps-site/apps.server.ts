import { cache } from "react";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { appList } from "./apps-catalog";

/** Every app in one language. Tallaby Pay follows its Admin switch, read again each time a page is rebuilt. */
export const getApps = cache(async (locale: string) => appList(locale, { tallabyPayLive: (await getTallabyPayFacts())?.live === true }));
