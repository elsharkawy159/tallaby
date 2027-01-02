import { FREE_ORDER_FEE_PIASTRES, BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { PLANS, type PlanLimits, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";
import { COMPARE_PUBLIC, compareSlug, publicAlternatives, publicCompetitors } from "./compare.lib";
import { FEATURE_PAGES, INTEGRATION_PAGES } from "./detail-pages.lib";
import { PRODUCT_PAGES } from "./product-pages.lib";
import { INDUSTRIES } from "./industries.lib";
import { formatEgp, formatNumber } from "./pricing.lib";
import { localizedUrl } from "./seo.lib";
import { SITE_URL } from "./site.lib";
import { SOLUTIONS } from "./solutions.lib";
import type { TallabyPayFacts } from "./tallaby-pay.server";
import { TOOL_SLUGS } from "./tools.lib";

/**
 * tallaby.com's /llms.txt (llmstxt.org): a plain English summary of Tallaby
 * for AI assistants, with links to the main pages. Served only on the
 * marketing host (proxy.ts); a store host never reaches app/llms.txt.
 *
 * Every number comes from the billing and plans modules, and every claim
 * follows the content-writer FACTS (.claude/skills/content-writer/FACTS.md):
 * Tallaby doesn't deliver, storefront payments go to the seller, stores sell
 * in their own currency. Link titles are the pages' own English meta titles.
 */
export { LLMS_TXT_PATH } from "./llms-txt-path.lib";

/** One link: a locale-free path and the `meta.<key>` whose title names it. */
export type LlmsLink = { path: string; metaKey: string };
export type LlmsSection = { heading: string; links: LlmsLink[] };

/** The linked pages, by section. Comparisons only while public (never a hidden or stale one). */
export function llmsTxtSections(comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()): LlmsSection[] {
  const open = publicCompetitors(comparePublic, undefined, now);
  const alternatives = publicAlternatives(comparePublic, now);
  const sections: LlmsSection[] = [
    {
      heading: "Product and pricing",
      links: [
        { path: "/", metaKey: "home" },
        { path: "/pricing", metaKey: "pricing" },
        { path: "/subscription", metaKey: "subscription" },
        { path: "/free-plan", metaKey: "freePlan" },
        { path: "/ecosystem", metaKey: "ecosystem" },
        { path: "/features", metaKey: "features" },
        ...FEATURE_PAGES.map((page) => ({ path: `/features/${page.slug}`, metaKey: `feature-${page.slug}` })),
        ...PRODUCT_PAGES.map((page) => ({ path: `/features/${page.slug}`, metaKey: `feature-${page.slug}` })),
      ],
    },
    {
      heading: "Integrations",
      links: [
        { path: "/integrations", metaKey: "integrations" },
        ...INTEGRATION_PAGES.map((page) => ({ path: `/integrations/${page.slug}`, metaKey: `integration-${page.slug}` })),
      ],
    },
    {
      heading: "Guides by store type and goal",
      links: [
        { path: "/industries", metaKey: "industries" },
        ...INDUSTRIES.map((industry) => ({ path: `/industries/${industry.slug}`, metaKey: `industry-${industry.slug}` })),
        { path: "/solutions", metaKey: "solutions" },
        ...SOLUTIONS.map((solution) => ({ path: `/solutions/${solution.slug}`, metaKey: `solution-${solution.slug}` })),
        { path: "/tools", metaKey: "tools" },
        ...TOOL_SLUGS.map((slug) => ({ path: `/tools/${slug}`, metaKey: `tool-${slug}` })),
      ],
    },
  ];
  if (open.length || alternatives.length) {
    sections.push({
      heading: "Comparisons",
      links: [
        { path: "/compare", metaKey: "compare" },
        ...open.map((competitor) => ({ path: `/compare/${compareSlug(competitor)}`, metaKey: `compare-${competitor.id}` })),
        ...(alternatives.length ? [{ path: "/alternatives", metaKey: "alternatives" }] : []),
        ...alternatives.map((competitor) => ({ path: `/alternatives/${competitor.id}`, metaKey: `alternatives-${competitor.id}` })),
      ],
    });
  }
  sections.push({
    heading: "Help and company",
    links: [
      { path: "/faq", metaKey: "faq" },
      { path: "/blog", metaKey: "blog" },
      { path: "/changelog", metaKey: "changelog" },
      { path: "/about", metaKey: "about" },
      { path: "/partners", metaKey: "partners" },
      { path: "/contact", metaKey: "contact" },
    ],
  });
  return sections;
}

/**
 * The facts paragraph list, numbers from code. `pay`: Tallaby Pay's switch
 * and fee (`getTallabyPayFacts`); it is named only while live, and with no
 * answer it isn't named at all, as on the home page.
 */
function keyFacts(pay: TallabyPayFacts | null): string[] {
  /** "EGP 499": our prices are EGP only (owner, 2026-12-22). */
  const egp = (piastres: number) => `EGP ${formatEgp(piastres / 100)}`;
  const { free, basic, pro } = PLANS;
  const limits = (plan: PlanLimits) =>
    `up to ${formatNumber(plan.maxStores)} ${plan.maxStores === 1 ? "store" : "stores"}, ${plan.maxStoreLanguages === null ? "unlimited" : formatNumber(plan.maxStoreLanguages)} store languages and ${formatNumber(plan.maxStaff)} team members`;
  const payLive = pay?.live === true;
  return [
    "Tallaby's Arabic brand name is طلبي. Tallaby is an Egyptian company based in Cairo.",
    `Free plan (called Starter on the site): no monthly fee and no percentage of sales; ${egp(FREE_ORDER_FEE_PIASTRES)} per created order, taken from the store's prepaid wallet. Includes ${formatNumber(aiCreditsMonthlyShown("free"))} AI credits and ${formatNumber(free.emailsMonthly)} campaign emails a month, ${limits(free)}.`,
    `Plus plan: ${egp(BASIC_MONTHLY_PIASTRES)} a month (or ${egp(BASIC_MONTHLY_PIASTRES * 10)} a year) from the store wallet, no order fee, ${formatNumber(aiCreditsMonthlyShown("basic"))} AI credits and ${formatNumber(basic.emailsMonthly)} campaign emails a month, ${limits(basic)}.`,
    `Pro plan: ${egp(PRO_MONTHLY_PIASTRES)} a month (or ${egp(PRO_MONTHLY_PIASTRES * 10)} a year) from the store wallet, no order fee, ${formatNumber(aiCreditsMonthlyShown("pro"))} AI credits and ${formatNumber(pro.emailsMonthly)} campaign emails a month, ${limits(pro)}.`,
    "Every plan has the tools to run a store: products, orders, shipping, marketing, AI assistants and the main reports. Google Sheets and the product and channel reports are on Plus and Pro; API keys and webhooks are on Pro only. Paid plans can be billed yearly for the price of 10 months. AI credits renew every week (shown as a monthly figure). All prices and the store wallet are in Egyptian pounds (EGP).",
    `A store is public and takes orders from day one with no card. On the Free plan, a first wallet top-up within ${ORDER_GRACE_DAYS_NEW} days (at least ${egp(TOP_UP_MIN_PIASTRES)}, which covers ${formatNumber(TOP_UP_MIN_PIASTRES / FREE_ORDER_FEE_PIASTRES)} orders) is needed to keep the store online and send campaigns. Orders show in the dashboard before the top-up.`,
    `Payments go to the seller: cash on delivery (with an optional deposit before shipping), InstaPay and Egyptian mobile wallets pay the seller's own details, and cards go through the seller's own Paymob or Kashier account. Tallaby takes no cut of ${payLive ? "these sales" : "sales"}.`,
    ...(payLive
      ? [
          `Tallaby Pay, for stores selling in Egyptian pounds: shoppers pay online by card, mobile wallet or Meeza, in cash at Fawry and Aman, or in instalments, with no payment gateway account. It is on the Plus and Pro plans only. Tallaby Pay's fee is ${pay.feePercent}%; the seller can withdraw the money once the order is delivered.`,
        ]
      : []),
    "Tallaby does not deliver orders. Sellers can connect their store with many shipping companies, using their own accounts, or use their own riders. Available now: Bosta (direct) and Wassalha by Egypt Post (an upload sheet); more are coming.",
    "Sell in Egypt and worldwide: each store chooses its own currency and the countries it ships to.",
    "Live integrations: shipping companies (Bosta, Wassalha), Paymob, Kashier, Meta Pixel and Conversions API, TikTok Pixel, Snapchat Pixel, Google Analytics 4, Google Tag Manager, Google Sheets, Shopify product import and product feeds.",
    "Stores add optional apps from the App Center, such as a size chart that suggests a shopper's size on the product page. Each app's price is shown in the dashboard before the seller turns it on.",
    "Stores are built from ready-made themes and edited in a visual builder, in Arabic and English. AI writes product titles and descriptions in both languages.",
    "Every store gets a free yourbrand.mytallaby.com address and can connect its own domain.",
  ];
}

/**
 * The whole file. `title(metaKey)` gives a page's English meta title; `pay`
 * is Tallaby Pay's live switch and fee (null: not named).
 */
export function buildLlmsTxt(
  title: (metaKey: string) => string,
  sections: LlmsSection[] = llmsTxtSections(),
  pay: TallabyPayFacts | null = null,
): string {
  const lines = [
    "# Tallaby (طلبي)",
    "",
    "> Tallaby is an online store builder. Sellers open their own branded online store, with no code, and sell in Egypt and worldwide. The free plan has no monthly fee and charges a small flat fee per order; Plus and Pro are fixed monthly prices with no order fee.",
    "",
    "Tallaby is for small sellers and brands, mostly in Egypt and the Arab world, who sell on Instagram, Facebook or WhatsApp and want a store of their own. The site and the dashboard are in Arabic (default) and English.",
    "",
    "## Key facts",
    "",
    ...keyFacts(pay).map((fact) => `- ${fact}`),
    "",
    ...sections.flatMap((section) => [
      `## ${section.heading}`,
      "",
      ...section.links.map((link) => `- [${title(link.metaKey)}](${localizedUrl("en", link.path)})`),
      "",
    ]),
    "## Themes",
    "",
    `- [Tallaby Themes](${themesUrl("en", "/")}): every free theme, by industry, style and color, with a live demo and a button that adds it to a Tallaby store.`,
    "",
    "## Apps",
    "",
    `- [Tallaby Apps](${appsUrl("en", "/")}): every app and integration for Tallaby stores, by category, each with a button that adds it to a store.`,
    "",
    "## Docs",
    "",
    `- [Tallaby Docs](${docsUrl("en", "/")}): step-by-step guides and reference. Its own index for AI assistants is ${docsOrigin()}/llms.txt.`,
    "",
    "## Languages",
    "",
    `- The English pages above live under ${SITE_URL}/en; the same pages in Arabic are at the same path without /en (for example ${localizedUrl("ar", "/pricing")}).`,
    `- Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ];
  return lines.join("\n");
}
