import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { buildLlmsTxt, llmsTxtSections } from "@/lib/marketing/llms-txt.lib";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";

/**
 * tallaby.com's /llms.txt: a plain English summary for AI assistants
 * (lib/marketing/llms-txt.lib.ts). proxy.ts lets it through on the marketing
 * host only; a store host's /llms.txt is the store's 404.
 *
 * Static like app/sitemap.xml: rebuilt daily (`day`) so a comparison whose facts
 * age out drops from the links without a deploy, and Tallaby Pay is named only
 * while its switch is on (a failed read leaves it out).
 */
async function llmsTxt(): Promise<string> {
  "use cache";
  cacheLife("day");
  const [t, pay] = await Promise.all([getTranslations({ locale: "en", namespace: "meta" }), getTallabyPayFacts("day")]);
  return buildLlmsTxt((key) => t(`${key}.title`), llmsTxtSections(), pay);
}

export async function GET() {
  return new Response(await llmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
