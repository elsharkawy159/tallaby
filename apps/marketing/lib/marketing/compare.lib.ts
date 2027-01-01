import {
  BadgePercent,
  CreditCard,
  Headset,
  Languages,
  Megaphone,
  Palette,
  Rocket,
  Smartphone,
  Sparkles,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { COMPETITOR_PRICES, type CompetitorPriceKey } from "./pricing.lib";

/**
 * /compare, /compare/[slug] and /alternatives/[id] (`SEO_PLAN.md` §4.2, §9.2–9.3, S-06).
 *
 * THE SWITCH: on since 2026-11-10 (the owner approved S-06 on 2026-11-10). Facts come from
 * `docs/seo-research/04-compare-2026-11-10.md`, and the 16 deeper rows plus the
 * cost example from `docs/seo-research/05-compare-deep-2026-11-10.md`. Every competitor
 * with `publish: true` and enough official facts is indexable, in the sitemap
 * (lastmod = its facts date) and linked from the footer and hubs. Set it back to
 * false and they are all noindex and unlinked again; nothing else changes.
 */
export const COMPARE_PUBLIC = true;

/** y = yes, n = no, p = partly. An unverified fact has no value at all: its row isn't shown. */
export type CellStatus = "y" | "n" | "p";

/**
 * Where a fact comes from. Only `official` (the competitor's own product, pricing
 * or help pages) and `official-blog` count toward `MIN_VERIFIED_FACTS`.
 * `descriptive` is what a thing plainly is (a Facebook page has no domain), shown but not counted.
 */
export type FactMark = "official" | "official-blog" | "third-party" | "descriptive";

export type CompareRowId =
  | "freePlan"
  | "monthly"
  | "orderFee"
  | "salesShare"
  | "activation"
  | "yearly"
  | "trial"
  | "gatewayFees"
  | "limits"
  | "signup"
  | "noCode"
  | "dragDrop"
  | "import"
  | "domain"
  | "arabicAdmin"
  | "multiStore"
  | "staff"
  | "export"
  | "templates"
  | "changeTemplate"
  | "bilingual"
  | "cod"
  | "fakeOrders"
  | "egyptGateways"
  | "transfer"
  | "wallets"
  | "fawry"
  | "installments"
  | "egyptCarriers"
  | "bosta"
  | "riders"
  | "zones"
  | "abandoned"
  | "email"
  | "feeds"
  | "landingPages"
  | "apps"
  | "aiProductCopy"
  | "aiTranslate"
  | "aiImages"
  | "aiAssistant"
  | "mcp"
  | "aiLimits"
  | "aiStoreBuilder"
  | "pos"
  | "mobileApp"
  | "support"
  | "language"
  | "currencies"
  | "egpPricing"
  | "availableInEgypt";

/**
 * The rows, in page order. Tallaby's value comes from the code (the comment
 * says where), never from a competitor page; its text is `comparePage.rows.<id>.tallaby`.
 * Rows where Tallaby is `n` stay visible (§4.2: honest tables).
 */
export const COMPARE_GROUPS: readonly { id: string; icon: LucideIcon; rows: readonly { id: CompareRowId; tallaby: CellStatus }[] }[] = [
  {
    id: "pricing",
    icon: BadgePercent,
    rows: [
      { id: "freePlan", tallaby: "y" }, // PLANS.free, FREE_ORDER_FEE_PIASTRES
      { id: "monthly", tallaby: "y" }, // PRO_MONTHLY_PIASTRES
      { id: "orderFee", tallaby: "y" }, // Free pays per order, Pro doesn't
      { id: "salesShare", tallaby: "y" }, // flat fee, no % of the order value
      { id: "activation", tallaby: "p" }, // F-84i trial, ORDER_GRACE_DAYS_NEW + TOP_UP_MIN
      { id: "yearly", tallaby: "y" }, // Basic and Pro, monthly or yearly (10 x monthly, planPiastres) from the wallet
      { id: "trial", tallaby: "n" }, // no trial since 0119; Free itself has no monthly fee
      { id: "gatewayFees", tallaby: "y" }, // the seller's own Paymob/Kashier (F-39): no Tallaby fee on top
      { id: "limits", tallaby: "y" }, // PLANS.*.maxStores
    ],
  },
  {
    id: "setup",
    icon: Rocket,
    rows: [
      { id: "signup", tallaby: "y" },
      { id: "noCode", tallaby: "y" },
      { id: "dragDrop", tallaby: "y" }, // element-tree builder (rule 17)
      { id: "import", tallaby: "y" }, // Excel, URL and Shopify import
      { id: "domain", tallaby: "y" }, // PLANS.*.customDomain
      { id: "arabicAdmin", tallaby: "y" }, // dashboard default locale ar
      { id: "multiStore", tallaby: "y" }, // PLANS.*.maxStores: free 1, basic 5, pro 10
      { id: "staff", tallaby: "y" }, // F-09, live 2026-12-18: PLANS.*.maxStaff
      { id: "export", tallaby: "y" }, // products, orders (F-04b) and customers (F-01d) to Excel
    ],
  },
  {
    id: "design",
    icon: Palette,
    rows: [
      { id: "templates", tallaby: "y" },
      { id: "changeTemplate", tallaby: "y" },
      { id: "bilingual", tallaby: "y" },
    ],
  },
  {
    id: "payments",
    icon: CreditCard,
    rows: [
      { id: "cod", tallaby: "y" },
      { id: "fakeOrders", tallaby: "y" }, // F-02 blocklist + WhatsApp confirm
      { id: "egyptGateways", tallaby: "y" }, // seller's own Paymob / Kashier (F-39)
      { id: "transfer", tallaby: "y" }, // F-21p
      { id: "wallets", tallaby: "y" }, // payments/store-methods.ts: Vodafone Cash, e& Cash, WE Pay, Orange Cash, paid to the seller
      { id: "fawry", tallaby: "y" }, // the seller's own EasyKash (F-98): cash at Fawry
      { id: "installments", tallaby: "y" }, // the seller's own EasyKash (F-98)
    ],
  },
  {
    id: "shipping",
    icon: Truck,
    rows: [
      { id: "egyptCarriers", tallaby: "y" }, // Bosta, Wassalha sheet
      { id: "bosta", tallaby: "y" }, // per-store Bosta (0106): waybills and tracking from the dashboard
      { id: "riders", tallaby: "y" },
      { id: "zones", tallaby: "y" },
    ],
  },
  {
    id: "marketing",
    icon: Megaphone,
    rows: [
      { id: "abandoned", tallaby: "y" }, // F-03 missed orders
      { id: "email", tallaby: "y" }, // PLANS.*.emailsMonthly
      { id: "feeds", tallaby: "y" }, // F-11
      { id: "landingPages", tallaby: "p" }, // F-132 landing templates; funnels (F-08) are not built
      { id: "apps", tallaby: "p" },
    ],
  },
  {
    id: "ai",
    icon: Sparkles,
    rows: [
      { id: "aiProductCopy", tallaby: "y" }, // AI-1 autofill, every plan
      { id: "aiTranslate", tallaby: "p" }, // autofill writes Arabic and English at once; no translate button for existing copy
      { id: "aiImages", tallaby: "n" }, // photos are read as input, never generated or edited
      { id: "aiAssistant", tallaby: "y" }, // F-135 Tallaby Mate (`mate_enabled`, on in production)
      { id: "mcp", tallaby: "y" }, // F-29 OAuth + /mcp product tools (Claude, ChatGPT)
      { id: "aiLimits", tallaby: "y" }, // aiCreditsMonthlyShown (120 / 600 / 2,000), stated on /pricing
      { id: "aiStoreBuilder", tallaby: "y" }, // F-82, on by default; the home page offers it too
    ],
  },
  {
    id: "channels",
    icon: Smartphone,
    rows: [
      { id: "pos", tallaby: "n" },
      { id: "mobileApp", tallaby: "p" }, // no app-store app; the dashboard installs as a PWA with push alerts (F-06)
    ],
  },
  { id: "support", icon: Headset, rows: [{ id: "support", tallaby: "y" }] },
  {
    id: "language",
    icon: Languages,
    rows: [
      { id: "language", tallaby: "y" },
      { id: "currencies", tallaby: "n" },
      { id: "egpPricing", tallaby: "y" }, // plans, fees and the wallet are all EGP
      { id: "availableInEgypt", tallaby: "y" },
    ],
  },
];

/** One fact about a competitor, with the page that proves it (`SEO_PLAN.md` §4.2). Its text is `competitors.<id>.cells.<row>`. */
export type CompetitorFact = {
  status: CellStatus;
  /** The page the fact was read on: an https URL, or a short note for a `descriptive` fact. */
  source: string;
  /** ISO date the source was read. */
  checkedOn: string;
  mark: FactMark;
};

/** A month on a competitor's plan, from its listed prices. All keys of one receipt share a currency. */
export type CompetitorReceipt = {
  /** The monthly subscription; none for a plan paid per order. */
  base?: CompetitorPriceKey;
  perOrder?: CompetitorPriceKey;
  /** A percentage the platform adds to online payments: shown as a line, never added to the total. */
  saleFee?: CompetitorPriceKey;
};

export type Competitor = {
  id: string;
  category: "eg" | "global" | "other";
  featured?: boolean;
  /** Latin name for the search box and the page's chip. */
  latin: string;
  /** How sellers spell it in Arabic (§14.2), for the hub search; never a keyword list in copy. */
  arabicNames: readonly string[];
  /**
   * Public when `COMPARE_PUBLIC` is on. Off keeps a finished page in preview
   * (noindex, out of the sitemap) so the owner can release one competitor at a time.
   */
  publish: boolean;
  /** Only facts we can back up. No entry means the row isn't shown. */
  facts: Partial<Record<CompareRowId, CompetitorFact>>;
  /** Price tokens the competitor's copy uses (each in `COMPETITOR_PRICES`, with its own source). */
  prices: readonly CompetitorPriceKey[];
  /**
   * Build /alternatives/<id>, and list it on /compare and in the footer. Public
   * on its own (owner, 2027-01-01): it needs `COMPARE_PUBLIC`, enough official
   * facts and fresh ones, but not `publish`, which releases /compare/tallaby-vs-<id>.
   */
  alternative?: boolean;
  /** False for a competitor with an alternatives page only, so no near-copy of it exists at /compare/tallaby-vs-<id>. */
  comparePage?: false;
  /** The plan on the alternatives page's receipt: the cheapest one that takes online payments in a store. */
  receipt?: CompetitorReceipt;
  /** Drives the "How to move" step 2: Shopify has a direct import; the others go through Excel or a product link. */
  moveSteps: "shopify-import" | "excel-import";
  /**
   * False skips the page's "what {costOrders} orders cost" block, for a competitor
   * with no meaningful price (a Facebook page). Otherwise `competitors.<id>.cost` must exist.
   */
  costExample?: boolean;
};

/** True when the page shows the cost example, so `competitors.<id>.cost` is read. */
export const hasCostExample = (competitor: Pick<Competitor, "costExample" | "comparePage">) => competitor.costExample !== false && competitor.comparePage !== false;

/** Below this many official facts a comparison isn't worth a page. */
export const MIN_VERIFIED_FACTS = 4;

/** Facts older than this fail `compare-facts-age.test.ts`, and take a live page out of search (`factsAreFresh`): re-read the source. */
export const MAX_FACT_AGE_DAYS = 90;

const counts = (fact: CompetitorFact | undefined) => fact?.mark === "official" || fact?.mark === "official-blog";

/** The day the six comparisons were researched (raw notes: `docs/seo-research/04-compare-2026-11-10.md`). */
const READ_ON = "2026-11-10";

/** The day the five alternatives-only platforms were read (`docs/seo-research/07-alternatives-2027-01-01.md`). */
const NEW_READ_ON = "2027-01-01";

/** A fact read on the competitor's own page (or its own blog, roadmap or docs). */
const official = (status: CellStatus, source: string, checkedOn: string = READ_ON): CompetitorFact => ({ status, source, checkedOn, mark: "official" });
/** A fact from someone else's page (a partner's docs): shown, never counted. */
const thirdParty = (status: CellStatus, source: string, checkedOn: string = READ_ON): CompetitorFact => ({ status, source, checkedOn, mark: "third-party" });

const EO = {
  pricing: "https://www.easyorders.eg/pricing.md",
  ai: "https://www.easyorders.eg/create-ecommerce-store-with-ai.md",
  index: "https://www.easyorders.eg/index.md",
  themes: "https://www.easyorders.eg/themes.md",
  roadmap: "https://roadmap.easyorders.ai/ar",
  api: "https://public-api-docs.easy-orders.net",
  // Deep rows (05 doc):
  blogVsLightFunnels: "https://www.easyorders.eg/blog/لايت-فانلز-أم-ايزي-اوردرز-افضل-لإنشاء-م/",
  blogVsShopify: "https://www.easyorders.eg/blog/الفرق-بين-ايزي-اوردرز-وشوبيفاي/",
  blogShipping: "https://www.easyorders.eg/blog/أفضل-شركات-الشحن-الداخلي-في-مصر/",
  blogShater: "https://www.easyorders.eg/blog/افضل-شات-بوت-للمتاجر-الإلكترونية-شاطر/",
  roadmapExport: "https://roadmap.easyorders.ai/ar/features/cmw8n0sgi02jsm0jk8uoz95f8",
  roadmapFawry: "https://roadmap.easyorders.ai/ar/features/cmvs2dkgu00ijm0jknxgonecf",
  roadmapTranslate: "https://roadmap.easyorders.ai/ar/features/cmw3k010501wfm0jk16rqnewz",
  roadmapMcp: "https://roadmap.easyorders.ai/ar/features/cmvl4ugpm005im0lkokkcvzld",
  roadmapPos: "https://roadmap.easyorders.ai/ar/features/cmvr731f700fim0jkfhdk5er2",
  playApp: "https://play.google.com/store/apps/details?id=com.myeasyorders.seller",
};

const SHOPIFY = {
  pricing: "https://www.shopify.com/eg/pricing",
  builder: "https://www.shopify.com/website/builder",
  import: "https://help.shopify.com/en/manual/products/import-export/import-products",
  adminLanguages: "https://help.shopify.com/en/manual/your-account/languages",
  storeLanguages: "https://help.shopify.com/en/manual/international/languages/requirements",
  themes: "https://themes.shopify.com/themes?price%5B%5D=free",
  manualPayments: "https://help.shopify.com/en/manual/payments/manual-payments",
  freeTrial: "https://help.shopify.com/en/manual/intro-to-shopify/pricing-plans/free-trial",
  thirdPartyFees: "https://help.shopify.com/en/manual/your-account/manage-billing/billing-charges/types-of-charges/third-party-charges/third-party-transaction-fees",
  expansionStores: "https://help.shopify.com/en/manual/organization-settings/expansion-stores",
  users: "https://help.shopify.com/en/manual/your-account/users/manage-users",
  exportOrders: "https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders",
  kashierApp: "https://apps.shopify.com/kashier-online-payments",
  autoTranslate: "https://help.shopify.com/en/manual/international/languages/translate-adapt-app/automatic-translation",
  mediaGeneration: "https://help.shopify.com/en/manual/ai-powered-tools/media-generation",
  sidekick: "https://www.shopify.com/eg/sidekick",
  claudeConnector: "https://help.shopify.com/en/manual/ai-powered-tools/connecting-ai-tools/shopify-connector-for-claude",
  aiGenerate: "https://help.shopify.com/en/manual/ai-powered-tools/sidekick/generate-content",
  cardReaders: "https://help.shopify.com/en/manual/sell-in-person/hardware/card-readers/choosing-card-reader",
  app: "https://help.shopify.com/en/manual/shopify-admin/shopify-app",
  fraud: "https://help.shopify.com/en/manual/fulfillment/managing-orders/protecting-orders/fraud-analysis",
  paymentsCountries: "https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries",
  paymobDocs: "https://developers.paymob.com/paymob-docs/integration-paths/plugins/shopify",
  bostaApp: "https://apps.shopify.com/bosta-shipping-app",
  zones: "https://help.shopify.com/en/manual/fulfillment/setup/shipping-rates/shipping-zones",
  email: "https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/email/pricing",
  googleApp: "https://apps.shopify.com/google",
  apps: "https://www.shopify.com/compare/shopify-vs-wix",
  magic: "https://www.shopify.com/magic",
};

const WOO = {
  pricing: "https://woocommerce.com/pricing/",
  vsShopify: "https://woocommerce.com/woocommerce-vs-shopify/",
  siteEditor: "https://wordpress.org/documentation/article/site-editor/",
  csv: "https://woocommerce.com/document/product-csv-importer-exporter/",
  wpcomPricing: "https://wordpress.com/pricing/",
  translation: "https://translate.wordpress.org/projects/wp-plugins/woocommerce/",
  themes: "https://api.wordpress.org/themes/info/1.2/?action=query_themes&request%5Btag%5D=e-commerce",
  polylang: "https://wordpress.org/plugins/polylang/",
  cod: "https://woocommerce.com/document/woocommerce-features/cash-on-delivery/",
  gateways: "https://woocommerce.com/document/premium-payment-gateway-extensions/",
  wooPaymentsCountries: "https://woocommerce.com/document/woopayments/compatibility/countries/",
  paymob: "https://wordpress.org/plugins/paymob-for-woocommerce/",
  bosta: "https://wordpress.org/plugins/bosta-woocommerce/",
  zones: "https://woocommerce.com/document/setting-up-shipping-zones/",
  automateWoo: "https://woocommerce.com/products/automatewoo/",
  mailpoet: "https://wordpress.org/plugins/mailpoet/",
  google: "https://wordpress.org/plugins/google-listings-and-ads/",
  marketplace: "https://woocommerce.com/products/",
  aiBeta: "https://developer.woocommerce.com/2026/05/25/improve-product-listings/",
  wpcomAi: "https://wordpress.com/blog/2026/10/31/changelog-site-store-ai/",
  support: "https://woocommerce.com/support-policy/",
  refund: "https://woocommerce.com/refund-policy/",
  subscriptions: "https://woocommerce.com/document/managing-woocommerce-com-subscriptions/activate-and-manage-your-subscriptions/",
  roles: "https://woocommerce.com/document/roles-capabilities/",
  fawrySearch: "https://wordpress.org/plugins/search/fawry/",
  weglot: "https://woocommerce.com/products/weglot-translate-woocommerce/",
  aiImageEnhancer: "https://woocommerce.com/products/ai-image-enhancer/",
  wooAi: "https://woocommerce.com/products/woocommerce-ai/",
  mcp: "https://developer.woocommerce.com/docs/features/mcp/",
  pos: "https://woocommerce.com/document/woo-mobile-app-point-of-sale-mode/",
  mobile: "https://woocommerce.com/mobile/",
};

const EC = {
  pricing: "https://expandcart.com/ar/الاسعار/",
  home: "https://expandcart.com/ar/",
  egypt: "https://expandcart.com/ar/ultimate-plan-eg/",
  fawaterak: "https://expandcart.com/ar/partnership-between-fawaterak-and-al-ahli-bank/",
  bosta: "https://expandcart.com/ar/expandcart_bosta/",
  pos: "https://expandcart.com/ar/نظام-نقاط-البیع/",
};

const SALLA = {
  plans: "https://salla.com/plans",
  planPrices: "https://salla.com/ar-sa/plans",
  planHelp: "https://help.salla.sa/article/إدارة-باقة-المتجر/rhzl2dh5f5f9uz0qo813nttb",
  paymentsHelp: "https://help.salla.sa/article/تفعيل-طرق-الدفع-في-المتجر/dcrwxldslve7spa8eqdgii8g",
  import: "https://help.salla.sa/article/استيراد-المنتجات-من-منصات-أخرى/mtdg1com53fnlfgt14twklrm",
  aiInfo: "https://salla.com/ai-info/",
  payments: "https://salla.com/payments",
  marketing: "https://salla.com/marketing",
  landingPages: "https://help.salla.sa/article/صفحات-الهبوط-بوابتك-لتحويل-النقرات-إلى-مبيعات/gn0ej4ydhbabd1m9qwnv9pvv",
  chatgpt: "https://help.salla.sa/article/ربط-متجرك-مع-chatgpt/ptsfc31snxw704refay9v2ry",
  terms: "https://salla.com/terms",
  storeList: "https://help.salla.sa/article/إدارة-قائمة-المتاجر-المرتبطة/t9z4bp7g0vo1rcdvq4h4k9b3",
  staff: "https://help.salla.sa/article/-موظفو-المتجر/omuml4pu7pz3o82os6cifozx",
  exportOrders: "https://help.salla.sa/article/-تصدير-الطلبات/euirzajvhdhdk6b2e0r4tcj8",
  bosta: "https://help.salla.sa/article/الربط-مع-بوسطة-للشحن-والتوصيل/bxseyrqxghbqhxex998hoqza",
  translation: "https://help.salla.sa/article/1878085895",
  sowarApp: "https://apps.salla.sa/en/app/182060168",
  mushammir: "https://help.salla.sa/article/مشمر-من-سلة-داخل-لوحة-التحكم/yk5eshal37rwrkfne80sith7",
  mushammirDesign: "https://help.salla.sa/article/مساعد-من-سلة-لتصميم-المتجر/uth70rasojmmwkvuiz2yocys",
  point: "https://help.salla.sa/article/الإعداد-الذاتي-الجديدة-لسلة-بوينت-كاشير-مجاني-لمتجرك/q53eim0csvel80xzzyfpe9o7",
  iosApp: "https://apps.apple.com/sa/app/سلة/id1148458340?l=ar",
};

const ZID = {
  pricing: "https://zid.eg/ar/pricing/",
  saudiPricing: "https://zid.sa/ar/pricing/",
  home: "https://zid.eg/ar/",
  faq: "https://help.zid.sa/ar/getting-started/faq",
  themeEditor: "https://help.zid.sa/ar/online-store/theme-editor",
  move: "https://help.zid.sa/ar/getting-started/move-to-zid",
  help: "https://help.zid.sa/ar",
  languages: "https://help.zid.sa/ar/settings/languages-currencies",
  abandoned: "https://help.zid.sa/ar/communications/abandoned-carts",
  ai: "https://help.zid.sa/ar/getting-started/ai-assistant",
  navigation: "https://help.zid.sa/ar/getting-started/navigation",
  team: "https://help.zid.sa/ar/store-settings/team",
  importExport: "https://help.zid.sa/ar/products/import-export",
  zidAi: "https://help.zid.sa/ar/apps/zid-ai",
  mcp: "https://help.zid.sa/ar/apps/mcp",
  posPlans: "https://help.zid.sa/ar/pos/plans",
  iosApp: "https://apps.apple.com/eg/app/id6443907047?l=ar",
};

/**
 * Every competitor with its sourced facts. Add a fact only with the page that
 * proves it (`official`); a fact we couldn't verify is left out, so its row
 * isn't shown. `publish` is the owner's per-competitor release (S-06):
 * EasyOrders and Shopify go first when `COMPARE_PUBLIC` flips (SEO_PLAN §1.1 D5).
 */
export const COMPETITORS: readonly Competitor[] = [
  {
    id: "easyorders",
    category: "eg",
    featured: true,
    latin: "EasyOrders",
    arabicNames: ["ايزي اوردرز", "ايزي اوردر", "إيزي أوردرز", "easy orders"],
    publish: true,
    alternative: true,
    moveSteps: "excel-import",
    prices: ["eoOrderFee", "eoPro", "eoActivation"],
    receipt: { perOrder: "eoOrderFee" },
    facts: {
      freePlan: official("p", EO.ai),
      monthly: official("y", EO.pricing),
      orderFee: official("y", EO.pricing),
      salesShare: official("y", EO.ai),
      activation: official("p", EO.ai),
      trial: official("p", EO.ai),
      gatewayFees: official("y", EO.blogVsLightFunnels),
      limits: official("y", EO.pricing),
      noCode: official("y", EO.index),
      dragDrop: official("y", EO.index),
      domain: official("p", EO.pricing),
      arabicAdmin: official("y", EO.ai),
      staff: official("y", EO.blogVsShopify),
      // Product export is a merchant request on the roadmap; merchants there mention an orders sheet.
      export: official("p", EO.roadmapExport),
      templates: official("y", EO.themes),
      // Its public roadmap lists these as merchant requests, not built yet.
      bilingual: official("n", EO.roadmap),
      cod: official("y", EO.pricing),
      fakeOrders: official("y", EO.index),
      egyptGateways: official("p", EO.index),
      wallets: official("p", EO.pricing),
      fawry: official("n", EO.roadmapFawry),
      egyptCarriers: official("p", EO.index),
      bosta: official("p", EO.blogShipping),
      zones: official("y", EO.api),
      abandoned: official("n", EO.roadmap),
      feeds: official("y", EO.index),
      landingPages: official("y", EO.index),
      apps: official("n", EO.roadmap),
      aiProductCopy: official("y", EO.ai),
      aiTranslate: official("n", EO.roadmapTranslate),
      aiImages: official("y", EO.ai),
      mcp: official("n", EO.roadmapMcp),
      aiLimits: official("p", EO.blogShater),
      aiStoreBuilder: official("p", EO.ai),
      pos: official("n", EO.roadmapPos),
      mobileApp: official("y", EO.playApp),
      support: official("y", EO.index),
      currencies: official("y", EO.index),
      egpPricing: official("n", EO.pricing),
      availableInEgypt: official("y", EO.index),
    },
  },
  {
    id: "shopify",
    category: "global",
    featured: true,
    latin: "Shopify",
    arabicNames: ["شوبيفاي", "شوبيفاى", "شوبيفي"],
    publish: true,
    alternative: true,
    moveSteps: "shopify-import",
    prices: ["shopifyBasic", "shopifyGrow", "shopifyAdvanced", "shopifyGatewayFee"],
    receipt: { base: "shopifyBasic", saleFee: "shopifyGatewayFee" },
    facts: {
      freePlan: official("n", SHOPIFY.pricing),
      monthly: official("y", SHOPIFY.pricing),
      orderFee: official("n", SHOPIFY.pricing),
      salesShare: official("p", SHOPIFY.pricing),
      yearly: official("y", SHOPIFY.pricing),
      trial: official("y", SHOPIFY.freeTrial),
      gatewayFees: official("n", SHOPIFY.thirdPartyFees),
      limits: official("y", SHOPIFY.pricing),
      noCode: official("y", SHOPIFY.builder),
      dragDrop: official("y", SHOPIFY.builder),
      import: official("y", SHOPIFY.import),
      domain: official("y", SHOPIFY.pricing),
      arabicAdmin: official("y", SHOPIFY.adminLanguages),
      multiStore: official("p", SHOPIFY.expansionStores),
      staff: official("p", SHOPIFY.users),
      export: official("y", SHOPIFY.exportOrders),
      templates: official("y", SHOPIFY.themes),
      bilingual: official("y", SHOPIFY.storeLanguages),
      cod: official("y", SHOPIFY.manualPayments),
      fakeOrders: official("p", SHOPIFY.fraud),
      egyptGateways: official("p", SHOPIFY.paymentsCountries),
      transfer: official("p", SHOPIFY.manualPayments),
      // Kashier's own listing says "wallets" without naming them: shown, not counted.
      wallets: thirdParty("p", SHOPIFY.kashierApp),
      // From Paymob's own Shopify docs, not Shopify's: shown, not counted.
      installments: thirdParty("p", SHOPIFY.paymobDocs),
      egyptCarriers: official("p", SHOPIFY.bostaApp),
      bosta: official("p", SHOPIFY.bostaApp),
      zones: official("y", SHOPIFY.zones),
      abandoned: official("y", SHOPIFY.email),
      email: official("y", SHOPIFY.email),
      feeds: official("y", SHOPIFY.googleApp),
      landingPages: official("p", SHOPIFY.builder),
      apps: official("y", SHOPIFY.apps),
      aiProductCopy: official("y", SHOPIFY.magic),
      aiTranslate: official("p", SHOPIFY.autoTranslate),
      aiImages: official("y", SHOPIFY.mediaGeneration),
      aiAssistant: official("y", SHOPIFY.sidekick),
      mcp: official("y", SHOPIFY.claudeConnector),
      aiLimits: official("p", SHOPIFY.aiGenerate),
      aiStoreBuilder: official("y", SHOPIFY.builder),
      pos: official("p", SHOPIFY.cardReaders),
      mobileApp: official("y", SHOPIFY.app),
      support: official("y", SHOPIFY.pricing),
      egpPricing: official("n", SHOPIFY.pricing),
      availableInEgypt: official("y", SHOPIFY.paymentsCountries),
    },
  },
  {
    id: "woocommerce",
    category: "global",
    latin: "WooCommerce",
    arabicNames: ["ووكومرس", "ووكوميرس", "woo commerce"],
    publish: false,
    alternative: true,
    moveSteps: "excel-import",
    prices: ["wooHostingMin", "wooHostingMax", "wooExtMin", "wooExtMax"],
    receipt: { base: "wooHostingMin" },
    facts: {
      freePlan: official("y", WOO.pricing),
      monthly: official("p", WOO.pricing),
      orderFee: official("n", WOO.pricing),
      salesShare: official("y", WOO.pricing),
      yearly: official("p", WOO.pricing),
      trial: official("p", WOO.refund),
      gatewayFees: official("y", WOO.pricing),
      limits: official("y", WOO.vsShopify),
      noCode: official("p", WOO.siteEditor),
      dragDrop: official("p", WOO.siteEditor),
      import: official("y", WOO.csv),
      domain: official("p", WOO.wpcomPricing),
      arabicAdmin: official("y", WOO.translation),
      multiStore: official("p", WOO.subscriptions),
      staff: official("y", WOO.roles),
      export: official("p", WOO.csv),
      templates: official("y", WOO.themes),
      bilingual: official("p", WOO.polylang),
      cod: official("y", WOO.gateways),
      fakeOrders: official("n", WOO.cod),
      egyptGateways: official("y", WOO.paymob),
      transfer: official("p", WOO.paymob),
      installments: official("y", WOO.paymob),
      // Plugins by Paymob, XPay and Bosta, not by WooCommerce: shown, not counted.
      wallets: thirdParty("p", WOO.paymob),
      fawry: thirdParty("p", WOO.fawrySearch),
      egyptCarriers: official("p", WOO.bosta),
      bosta: thirdParty("p", WOO.bosta),
      zones: official("y", WOO.zones),
      abandoned: official("p", WOO.automateWoo),
      email: official("p", WOO.mailpoet),
      feeds: official("y", WOO.google),
      apps: official("y", WOO.marketplace),
      landingPages: official("y", WOO.siteEditor),
      aiProductCopy: official("p", WOO.aiBeta),
      // Marketplace extensions by Weglot and PerfectProduct.ai: shown, not counted.
      aiTranslate: thirdParty("p", WOO.weglot),
      aiImages: thirdParty("p", WOO.aiImageEnhancer),
      // WooCommerce AI is a beta for US stores in English only; POS mode's country list has no Egypt.
      aiAssistant: official("n", WOO.wooAi),
      mcp: official("p", WOO.mcp),
      aiLimits: official("n", WOO.wooAi),
      aiStoreBuilder: official("p", WOO.wpcomAi),
      pos: official("n", WOO.pos),
      mobileApp: official("y", WOO.mobile),
      support: official("p", WOO.support),
      egpPricing: official("n", WOO.pricing),
      availableInEgypt: official("y", WOO.wooPaymentsCountries),
    },
  },
  {
    id: "expandcart",
    category: "eg",
    latin: "ExpandCart",
    arabicNames: ["اكسباند كارت", "إكسباند كارت", "expand cart"],
    publish: false,
    alternative: true,
    moveSteps: "excel-import",
    prices: ["ecStandard", "ecUltimate"],
    receipt: { base: "ecStandard" },
    facts: {
      freePlan: official("p", EC.pricing),
      monthly: official("y", EC.pricing),
      orderFee: official("n", EC.pricing),
      salesShare: official("y", EC.pricing),
      yearly: official("y", EC.pricing),
      trial: official("y", EC.home),
      gatewayFees: official("y", EC.pricing),
      limits: official("p", EC.pricing),
      noCode: official("y", EC.home),
      import: official("p", EC.pricing),
      domain: official("y", EC.pricing),
      staff: official("p", EC.pricing),
      export: official("p", EC.pricing),
      templates: official("p", EC.pricing),
      bilingual: official("y", EC.pricing),
      // Paymob, Fawry, Bosta and Mylerz appear only as logos on its 2021 Egypt page (modified 2022).
      egyptGateways: official("p", EC.pricing),
      // Fawry only through Fawaterak (a 2022 page); Bosta from a 2020 page (modified 2021).
      fawry: official("p", EC.fawaterak),
      egyptCarriers: official("p", EC.egypt),
      bosta: official("y", EC.bosta),
      abandoned: official("p", EC.pricing),
      email: official("p", EC.pricing),
      feeds: official("p", EC.pricing),
      landingPages: official("p", EC.pricing),
      apps: official("y", EC.home),
      pos: official("y", EC.pos),
      support: official("p", EC.pricing),
      egpPricing: official("y", EC.pricing),
      availableInEgypt: official("y", EC.egypt),
    },
  },
  {
    id: "salla",
    category: "other",
    latin: "Salla",
    arabicNames: ["سلة", "منصة سلة"],
    publish: false,
    alternative: true,
    moveSteps: "excel-import",
    prices: ["sallaPlus", "sallaPro"],
    receipt: { base: "sallaPlus" },
    facts: {
      freePlan: official("y", SALLA.plans),
      monthly: official("y", SALLA.planPrices, NEW_READ_ON),
      orderFee: official("n", SALLA.planHelp),
      salesShare: official("p", SALLA.paymentsHelp),
      yearly: official("y", SALLA.plans),
      // Stopped for new stores on 2026-08-16 (its terms); the free Basic plan stays.
      trial: official("n", SALLA.terms),
      gatewayFees: official("p", SALLA.planHelp),
      limits: official("y", SALLA.plans),
      noCode: official("y", SALLA.plans),
      import: official("y", SALLA.import),
      domain: official("p", SALLA.plans),
      arabicAdmin: official("y", SALLA.aiInfo),
      multiStore: official("y", SALLA.storeList),
      staff: official("p", SALLA.staff),
      export: official("y", SALLA.exportOrders),
      templates: official("p", SALLA.aiInfo),
      bilingual: official("y", SALLA.aiInfo),
      cod: official("y", SALLA.paymentsHelp),
      fakeOrders: official("p", SALLA.payments),
      egyptGateways: official("n", SALLA.payments),
      transfer: official("p", SALLA.paymentsHelp),
      wallets: official("n", SALLA.payments),
      installments: official("p", SALLA.payments),
      bosta: official("p", SALLA.bosta),
      abandoned: official("y", SALLA.marketing),
      email: official("y", SALLA.marketing),
      feeds: official("y", SALLA.marketing),
      landingPages: official("y", SALLA.landingPages),
      apps: official("y", SALLA.aiInfo),
      aiProductCopy: official("p", SALLA.chatgpt),
      aiTranslate: official("p", SALLA.translation),
      // A third-party app (by HumanEcho) in Salla's app market: shown, not counted.
      aiImages: thirdParty("p", SALLA.sowarApp),
      aiAssistant: official("y", SALLA.mushammir),
      mcp: official("y", SALLA.chatgpt),
      aiLimits: official("p", SALLA.mushammirDesign),
      pos: official("y", SALLA.point),
      mobileApp: official("y", SALLA.iosApp),
      support: official("y", SALLA.aiInfo),
      egpPricing: official("n", SALLA.plans),
      availableInEgypt: official("n", SALLA.plans),
    },
  },
  {
    id: "zid",
    category: "eg",
    latin: "Zid",
    arabicNames: ["زد", "منصة زد"],
    publish: false,
    alternative: true,
    moveSteps: "excel-import",
    prices: ["zidRise", "zidGrowth"],
    receipt: { base: "zidRise" },
    facts: {
      freePlan: official("y", ZID.pricing),
      monthly: official("y", ZID.pricing),
      orderFee: official("n", ZID.pricing),
      salesShare: official("p", ZID.saudiPricing),
      yearly: official("y", ZID.pricing),
      gatewayFees: official("p", ZID.saudiPricing),
      limits: official("y", ZID.pricing),
      noCode: official("y", ZID.home),
      dragDrop: official("y", ZID.themeEditor),
      import: official("y", ZID.move),
      domain: official("p", ZID.faq),
      arabicAdmin: official("y", ZID.help),
      multiStore: official("y", ZID.navigation),
      staff: official("p", ZID.team),
      export: official("y", ZID.importExport),
      templates: official("y", ZID.home),
      bilingual: official("y", ZID.languages),
      cod: official("y", ZID.pricing),
      // Egyptian partners appear as logos on zid.eg; some of its Egypt pages are copies of the Saudi site.
      egyptGateways: official("p", ZID.home),
      transfer: official("p", ZID.pricing),
      installments: official("p", ZID.home),
      egyptCarriers: official("p", ZID.home),
      // A Bosta logo among its Egyptian partners on zid.eg, with no setup guide.
      bosta: official("p", ZID.home),
      abandoned: official("p", ZID.abandoned),
      email: official("p", ZID.help),
      feeds: official("p", ZID.faq),
      landingPages: official("p", ZID.pricing),
      apps: official("y", ZID.home),
      aiProductCopy: official("p", ZID.ai),
      aiTranslate: official("p", ZID.languages),
      aiImages: official("y", ZID.zidAi),
      aiAssistant: official("y", ZID.ai),
      mcp: official("y", ZID.mcp),
      aiLimits: official("p", ZID.themeEditor),
      aiStoreBuilder: official("p", ZID.themeEditor),
      pos: official("p", ZID.posPlans),
      mobileApp: official("y", ZID.iosApp),
      support: official("p", ZID.home),
      egpPricing: official("y", ZID.pricing),
      availableInEgypt: official("y", ZID.home),
    },
  },
  {
    id: "vondera",
    category: "eg",
    latin: "Vondera",
    arabicNames: ["فونديرا"],
    publish: false,
    alternative: true,
    comparePage: false,
    moveSteps: "excel-import",
    prices: ["vonderaLaunch", "vonderaGrowth", "vonderaScale"],
    receipt: { base: "vonderaLaunch" },
    facts: {
      freePlan: official("n", "https://www.vondera.app/llms.txt", NEW_READ_ON),
      monthly: official("y", "https://www.vondera.app/en/pricing", NEW_READ_ON),
      salesShare: official("y", "https://www.vondera.app/en/pricing", NEW_READ_ON),
      egpPricing: official("y", "https://www.vondera.app/en/pricing", NEW_READ_ON),
      cod: official("y", "https://www.vondera.app/en/pricing", NEW_READ_ON),
      egyptGateways: official("p", "https://www.vondera.app/llms.txt", NEW_READ_ON),
      egyptCarriers: official("p", "https://www.vondera.app/llms.txt", NEW_READ_ON),
      domain: official("p", "https://www.vondera.app/llms.txt", NEW_READ_ON),
      abandoned: official("p", "https://www.vondera.app/llms.txt", NEW_READ_ON),
      arabicAdmin: official("y", "https://www.vondera.app/en/help/vondera-mobile-app", NEW_READ_ON),
      pos: official("y", "https://www.vondera.app/en/ecosystem/vpos", NEW_READ_ON),
      mobileApp: official("y", "https://www.vondera.app/en/help/vondera-mobile-app", NEW_READ_ON),
    },
  },
  {
    id: "wuilt",
    category: "eg",
    latin: "Wuilt",
    arabicNames: ["ويلت"],
    publish: false,
    alternative: true,
    comparePage: false,
    moveSteps: "excel-import",
    prices: [],
    // No receipt: its store is free in Egypt, and its payment fees aren't published.
    facts: {
      freePlan: official("y", "https://wuilt.com/en/faqs", NEW_READ_ON),
      egpPricing: official("y", "https://wuilt.com/en/pricing", NEW_READ_ON),
      cod: official("y", "https://wuilt.com/shipments", NEW_READ_ON),
      egyptCarriers: official("y", "https://wuilt.com/shipments", NEW_READ_ON),
      arabicAdmin: official("y", "https://wuilt.com/", NEW_READ_ON),
      bilingual: official("y", "https://wuilt.com/en/faqs", NEW_READ_ON),
      dragDrop: official("n", "https://wuilt.com/en/home", NEW_READ_ON),
      apps: official("y", "https://help.wuilt.com/en/updates/your-store-now-has-a-full-app-center", NEW_READ_ON),
    },
  },
  {
    id: "youcan",
    category: "other",
    latin: "YouCan",
    arabicNames: ["يوكان", "يو كان"],
    publish: false,
    alternative: true,
    comparePage: false,
    moveSteps: "excel-import",
    prices: ["ycSolo", "ycCodFee", "ycOnlineFee"],
    receipt: { base: "ycSolo" },
    facts: {
      freePlan: official("p", "https://youcan.shop/en/pricing", NEW_READ_ON),
      monthly: official("y", "https://youcan.shop/llms.txt", NEW_READ_ON),
      salesShare: official("p", "https://youcan.shop/en/pricing", NEW_READ_ON),
      egpPricing: official("n", "https://youcan.shop/llms.txt", NEW_READ_ON),
      cod: official("y", "https://youcan.shop/en/checkout", NEW_READ_ON),
      egyptGateways: official("n", "https://youcan.shop/en/checkout", NEW_READ_ON),
      egyptCarriers: official("n", "https://youcan.shop/en/faq", NEW_READ_ON),
      fakeOrders: official("y", "https://youcan.shop/en/checkout", NEW_READ_ON),
      abandoned: official("y", "https://youcan.shop/en/checkout", NEW_READ_ON),
      landingPages: official("y", "https://youcan.shop/en/features", NEW_READ_ON),
      aiImages: official("y", "https://youcan.shop/en/mochi", NEW_READ_ON),
      apps: official("y", "https://youcan.shop/en/help/youcan-apps", NEW_READ_ON),
    },
  },
  {
    id: "wix",
    category: "global",
    latin: "Wix",
    arabicNames: ["ويكس"],
    publish: false,
    alternative: true,
    comparePage: false,
    moveSteps: "excel-import",
    prices: ["wixCore"],
    receipt: { base: "wixCore" },
    facts: {
      freePlan: official("p", "https://www.wix.com/plans", NEW_READ_ON),
      monthly: official("y", "https://www.wix.com/plans", NEW_READ_ON),
      egpPricing: official("n", "https://www.wix.com/plans", NEW_READ_ON),
      cod: official("y", "https://support.wix.com/en/article/setting-up-manual-offline-payments", NEW_READ_ON),
      egyptGateways: official("p", "https://support.wix.com/en/article/available-payment-providers-in-your-country", NEW_READ_ON),
      arabicAdmin: official("n", "https://support.wix.com/en/article/languages-available-in-wix", NEW_READ_ON),
      bilingual: official("p", "https://support.wix.com/en/article/wix-multilingual-request-additional-rtl-capabilities", NEW_READ_ON),
      aiStoreBuilder: official("y", "https://www.wix.com/ecommerce/website", NEW_READ_ON),
      templates: official("y", "https://www.wix.com/website/templates", NEW_READ_ON),
      apps: official("y", "https://www.wix.com/app-market", NEW_READ_ON),
      mobileApp: official("y", "https://support.wix.com/en/article/wix-stores-setting-up-and-managing-abandoned-carts", NEW_READ_ON),
    },
  },
  {
    id: "squarespace",
    category: "global",
    latin: "Squarespace",
    arabicNames: ["سكوير سبيس", "سكويرسبيس"],
    publish: false,
    alternative: true,
    comparePage: false,
    moveSteps: "excel-import",
    prices: ["sqBasic", "sqCore", "sqBasicFee"],
    receipt: { base: "sqBasic", saleFee: "sqBasicFee" },
    facts: {
      freePlan: official("n", "https://www.squarespace.com/pricing", NEW_READ_ON),
      monthly: official("y", "https://www.squarespace.com/pricing", NEW_READ_ON),
      salesShare: official("p", "https://www.squarespace.com/pricing", NEW_READ_ON),
      egpPricing: official("n", "https://www.squarespace.com/pricing", NEW_READ_ON),
      egyptGateways: official("n", "https://www.squarespace.com/payments", NEW_READ_ON),
      arabicAdmin: official("n", "https://support.squarespace.com/hc/en-us/articles/360000177507-Changing-your-account-and-site-language", NEW_READ_ON),
      bilingual: official("n", "https://support.squarespace.com/hc/en-us/articles/360000308127-Writing-in-your-language", NEW_READ_ON),
      abandoned: official("y", "https://www.squarespace.com/pricing", NEW_READ_ON),
      apps: official("y", "https://www.squarespace.com/pricing", NEW_READ_ON),
      mobileApp: official("y", "https://www.squarespace.com/payments", NEW_READ_ON),
    },
  },
  {
    id: "facebook-only",
    category: "other",
    latin: "Facebook page only",
    arabicNames: ["صفحة فيسبوك", "فيس بوك"],
    publish: false,
    moveSteps: "excel-import",
    prices: [],
    // A Page costs nothing to make; its real cost is time, which has no published price.
    costExample: false,
    // Only "a Page is free" is on Meta's own page; the rest is what a Page plainly is,
    // so this stays below MIN_VERIFIED_FACTS (no page) until Meta's own pages back more of it.
    facts: {
      freePlan: official("y", "https://www.facebook.com/business/tools/facebook-pages"),
      domain: { status: "n", source: "A Facebook Page has no store address of its own", checkedOn: READ_ON, mark: "descriptive" },
      templates: { status: "n", source: "A Facebook Page uses Facebook's own layout", checkedOn: READ_ON, mark: "descriptive" },
      egyptCarriers: { status: "n", source: "A Facebook Page connects to no shipping company", checkedOn: READ_ON, mark: "descriptive" },
      zones: { status: "n", source: "Shipping is agreed with each customer in messages", checkedOn: READ_ON, mark: "descriptive" },
    },
  },
];

export const compareSlug = (competitor: Pick<Competitor, "id">) => `tallaby-vs-${competitor.id}`;

/** Official facts only: what `MIN_VERIFIED_FACTS` counts. */
export function verifiedFactCount(competitor: Pick<Competitor, "facts">): number {
  return Object.values(competitor.facts).filter(counts).length;
}

const hasEnoughFacts = (competitor: Competitor) => verifiedFactCount(competitor) >= MIN_VERIFIED_FACTS;

/** Competitors with a /compare/tallaby-vs-<id> page: enough official facts (built, but noindex until public). */
export function publishableCompetitors(list: readonly Competitor[] = COMPETITORS): Competitor[] {
  return list.filter((competitor) => competitor.comparePage !== false && hasEnoughFacts(competitor));
}

/** Competitors with an /alternatives/<id> page: enough official facts (built, but noindex until public). */
export function alternativeCompetitors(list: readonly Competitor[] = COMPETITORS): Competitor[] {
  return list.filter((competitor) => competitor.alternative && hasEnoughFacts(competitor));
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True while every fact and price the page shows was read in the last
 * `MAX_FACT_AGE_DAYS` days (its oldest, `factsCheckedOn`). An unread or
 * unparsable date counts as stale.
 */
export function factsAreFresh(competitor: Pick<Competitor, "facts" | "prices">, now: number = Date.now()): boolean {
  const oldest = Date.parse(`${factsCheckedOn(competitor)}T00:00:00Z`);
  return Number.isFinite(oldest) && Math.floor((now - oldest) / DAY_MS) <= MAX_FACT_AGE_DAYS;
}

/**
 * True when this competitor's pages are public: the switch is on, it has its
 * facts, the owner released it, and its facts are still fresh. Facts past
 * `MAX_FACT_AGE_DAYS` turn the page back into a preview (noindex, out of the
 * sitemap and the hubs) until someone re-reads the sources, even if nobody
 * redeploys (the compare pages and the sitemap revalidate daily).
 */
export function isComparePublic(competitor: Competitor, comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()): boolean {
  return comparePublic && competitor.publish && competitor.comparePage !== false && hasEnoughFacts(competitor) && factsAreFresh(competitor, now);
}

/** The competitors whose pages are public (sitemap, footer, links from public pages). */
export function publicCompetitors(comparePublic: boolean = COMPARE_PUBLIC, list: readonly Competitor[] = COMPETITORS, now: number = Date.now()): Competitor[] {
  return publishableCompetitors(list).filter((competitor) => isComparePublic(competitor, comparePublic, now));
}

/** The competitors whose alternatives pages are public. */
export function publicAlternatives(comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()): Competitor[] {
  return comparePublic ? alternativeCompetitors().filter((competitor) => factsAreFresh(competitor, now)) : [];
}

/** True when /compare, the page for every platform, is public: at least one comparison or alternatives page is. */
export const isCompareHubPublic = (comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()) =>
  publicCompetitors(comparePublic, undefined, now).length > 0 || publicAlternatives(comparePublic, now).length > 0;

/*
 * Pages and route handlers pass `now` from `getPageNow()` (clock.server.ts) to the
 * functions below: a static page can't read the clock while it is prerendered.
 */

/** Robots for a compare page (or the hub, with no competitor); undefined leaves the indexable default. */
export function compareRobots(competitor?: Competitor, now: number = Date.now()) {
  const open = competitor ? isComparePublic(competitor, COMPARE_PUBLIC, now) : isCompareHubPublic(COMPARE_PUBLIC, now);
  return open ? undefined : { index: false, follow: false };
}

/** Robots for an alternatives page (or their hub, with no competitor). */
export function alternativeRobots(competitor?: Competitor, now: number = Date.now()) {
  const open = publicAlternatives(COMPARE_PUBLIC, now);
  return (competitor ? open.includes(competitor) : open.length > 0) ? undefined : { index: false, follow: false };
}

/**
 * Which comparisons a page may link: a public page links only public ones (never
 * a gated URL from a public page, §12.5); a preview page links every built one.
 */
export function compareLinkTargets(from?: Competitor, now: number = Date.now()): Competitor[] {
  const open = from ? isComparePublic(from, COMPARE_PUBLIC, now) : isCompareHubPublic(COMPARE_PUBLIC, now);
  return open ? publicCompetitors(COMPARE_PUBLIC, undefined, now) : publishableCompetitors();
}

export function findCompetitorBySlug(slug: string): Competitor | undefined {
  return publishableCompetitors().find((competitor) => compareSlug(competitor) === slug);
}

/** Every https source behind the shown facts and prices, first use first, each with the oldest day it was read. */
export function competitorSources(competitor: Pick<Competitor, "facts" | "prices">): { url: string; checkedOn: string }[] {
  const seen = new Map<string, string>();
  const add = (url: string, checkedOn: string) => {
    if (!url.startsWith("https://")) return;
    const before = seen.get(url);
    if (!before || checkedOn < before) seen.set(url, checkedOn);
  };
  for (const group of COMPARE_GROUPS) for (const row of group.rows) {
    const fact = competitor.facts[row.id];
    if (fact) add(fact.source, fact.checkedOn);
  }
  for (const key of competitor.prices) add(COMPETITOR_PRICES[key].source, COMPETITOR_PRICES[key].checkedOn);
  return [...seen].map(([url, checkedOn]) => ({ url, checkedOn }));
}

/** The date the page shows: the oldest read among its facts and prices, so it never overstates freshness. */
export function factsCheckedOn(competitor: Pick<Competitor, "facts" | "prices">): string {
  const dates = [
    ...Object.values(competitor.facts).map((fact) => fact!.checkedOn),
    ...competitor.prices.map((key) => COMPETITOR_PRICES[key].checkedOn),
  ];
  return dates.sort()[0] ?? "";
}

/** The table for one competitor: only rows with a fact, and no empty groups. */
export function comparisonTable(competitor: Pick<Competitor, "facts">) {
  return COMPARE_GROUPS.map((group) => ({
    id: group.id,
    icon: group.icon,
    rows: group.rows.flatMap((row) => {
      const fact = competitor.facts[row.id];
      return fact ? [{ id: row.id, tallaby: row.tallaby, competitor: fact.status, source: fact.source }] : [];
    }),
  })).filter((group) => group.rows.length > 0);
}

export const COMPARE_CATEGORIES = ["eg", "global", "other"] as const;

/** True when the /alternatives hub is public. */
export const isAlternativesHubPublic = (comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()) => publicAlternatives(comparePublic, now).length > 0;

/** The alternatives pages a page may link: the public ones, or every built one while none is public (preview). */
export function alternativesLinkTargets(now: number = Date.now()): Competitor[] {
  const open = publicAlternatives(COMPARE_PUBLIC, now);
  return open.length ? open : alternativeCompetitors();
}

/** The /alternatives page for a competitor, when a page may link it. */
export function alternativesPath(competitor: Competitor, now: number = Date.now()): string | null {
  return alternativesLinkTargets(now).includes(competitor) ? `/alternatives/${competitor.id}` : null;
}

/** The rows that settle most choices, in the order the alternatives page shows them. */
export const KEY_ROWS = [
  "freePlan", "monthly", "orderFee", "salesShare", "egpPricing", "cod", "egyptGateways", "egyptCarriers", "fakeOrders", "arabicAdmin", "bilingual", "dragDrop", "gatewayFees", "aiStoreBuilder", "apps", "pos", "mobileApp",
] as const satisfies readonly CompareRowId[];

/**
 * The short table: the first `max` key rows with a fact. It always keeps one row
 * where the competitor does more than Tallaby, when there is one, so the short
 * table is never only our good side.
 */
export function keyRows(competitor: Pick<Competitor, "facts">, max = 8) {
  const all = new Map(comparisonTable(competitor).flatMap((group) => group.rows.map((row) => [row.id, row] as const)));
  const rows = KEY_ROWS.flatMap((id) => all.get(id) ?? []);
  const ahead = (row: (typeof rows)[number]) => row.competitor === "y" && row.tallaby !== "y";
  const top = rows.slice(0, max);
  const honest = rows.find(ahead) ?? [...all.values()].find(ahead);
  return !honest || top.some(ahead) ? top : [...top.slice(0, max - 1), honest];
}

/**
 * The sitemap date of a compare or alternatives page: the day its facts were
 * read (`factsCheckedOn`), and for the two hubs the newest of their pages.
 * Undefined for any other path.
 */
export function compareLastModified(path: string, comparePublic: boolean = COMPARE_PUBLIC, now: number = Date.now()): string | undefined {
  const open = publicCompetitors(comparePublic, undefined, now);
  const alternatives = publicAlternatives(comparePublic, now);
  const newest = (list: Competitor[]) => list.map(factsCheckedOn).sort().at(-1);
  if (path === "/compare") return newest([...open, ...alternatives]);
  if (path === "/alternatives") return newest(alternatives);
  const competitor = open.find((other) => path === `/compare/${compareSlug(other)}`) ?? alternatives.find((other) => path === `/alternatives/${other.id}`);
  return competitor ? factsCheckedOn(competitor) : undefined;
}
