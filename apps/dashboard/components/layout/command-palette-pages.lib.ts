import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bike,
  Bot,
  Boxes,
  ChartLine,
  ClipboardList,
  FileBarChart,
  FileCheck,
  FolderTree,
  Gift,
  Globe,
  Handshake,
  Headphones,
  Images,
  KeyRound,
  Languages,
  LayoutGrid,
  LayoutTemplate,
  Lightbulb,
  Mail,
  MailCheck,
  Newspaper,
  Package,
  Palette,
  PanelTop,
  Percent,
  PhoneMissed,
  ReceiptText,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Truck,
  Users,
  BadgePercent,
  Banknote,
  UserCog,
  UserX,
} from "lucide-react";
import {
  STORE_SETTINGS_MENU,
  type StoreSettingsMenuKey,
} from "@/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib";
import { SIDEBAR_CONFIG, resolveSidebar, type NavEntry, type NavFeature } from "@/components/dashboard/sidebar.config";
import { fillStoreHref, type NavKey } from "./dashboard-routes.lib";

/** Parts of a settings page a seller may search for by name (EXTRA_SETTINGS). */
type SettingsPartKey = "contact" | "social" | "languages" | "policies" | "connectAi" | "apiKeys";

/** A translated label: a `nav.*` key or a `storeSettingsMenu.*` key. */
export type PaletteLabel = { ns: "nav"; key: NavKey } | { ns: "storeSettingsMenu"; key: StoreSettingsMenuKey | SettingsPartKey };

export interface PalettePage {
  /** A filled href (never a `[storeId]` pattern). */
  href: string;
  label: PaletteLabel;
  /** The sidebar section (or Store settings) it sits in, shown after the title and searched. */
  section?: PaletteLabel;
  icon: LucideIcon;
  /** Other words it is found by (English and Arabic), besides its title and section. */
  keywords: readonly string[];
  /** Labels of other menu entries that open the same page (searched too). */
  aliases: readonly PaletteLabel[];
  newTab?: boolean;
}

/** The sidebar's feature flags plus the settings menu's (Phone alerts only while push is set up). */
export type PaletteFeatures = Partial<Record<NavFeature | "phoneAlerts", boolean>>;

const nav = (key: NavKey): PaletteLabel => ({ ns: "nav", key });
const settingsLabel = (key: StoreSettingsMenuKey | SettingsPartKey): PaletteLabel => ({ ns: "storeSettingsMenu", key });

/** Icons for sidebar group items, which have none in the sidebar (decoration only; the group's icon otherwise). */
const PAGE_ICONS: Partial<Record<NavKey, LucideIcon>> = {
  allOrders: ShoppingBag,
  missedOrders: PhoneMissed,
  pendingCarts: ShoppingCart,
  deliveryTracking: Truck,
  riders: Bike,
  manageProducts: Package,
  sellerCategories: FolderTree,
  sellerBrands: Tag,
  inventory: Boxes,
  customers: Users,
  reviews: Star,
  subscribers: MailCheck,
  coupons: Gift,
  marketingTools: BadgePercent,
  tracking: Activity,
  emailCampaigns: Mail,
  affiliates: Handshake,
  catalogShare: Share2,
  reports: FileBarChart,
  storeAnalytics: ChartLine,
  reportProducts: Package,
  reportChannels: Share2,
  reportExpenses: ReceiptText,
  tallabyPayEarnings: Banknote,
  websiteOverview: Globe,
  templates: LayoutGrid,
  designSystem: Palette,
  pages: PanelTop,
  blog: Newspaper,
  forms: ClipboardList,
  mediaLibrary: Images,
};

/**
 * Search words for the pages, keyed by `nav.<key>` or `settings.<key>`, so common words
 * (shipping, domain, pixel, شحن، دفع…) find the page whose title says it differently.
 */
const KEYWORDS: Record<string, readonly string[]> = {
  "nav.allOrders": ["orders", "sales", "طلبات", "مبيعات"],
  "nav.missedOrders": ["abandoned", "not completed", "لم تكتمل", "متروكة"],
  "nav.pendingCarts": ["abandoned carts", "cart", "سلة", "سلات"],
  "nav.deliveryTracking": ["shipping", "delivery", "shipments", "track", "شحن", "توصيل", "شحنات", "تتبع"],
  "nav.riders": ["riders", "couriers", "delivery", "مندوب", "مناديب", "توصيل"],
  "nav.manageProducts": ["products", "items", "منتجات"],
  "nav.inventory": ["stock", "quantity", "مخزون", "كمية"],
  "nav.customers": ["clients", "buyers", "عملاء", "زبائن"],
  "nav.reviews": ["reviews", "questions", "ratings", "تقييمات", "أسئلة"],
  "nav.subscribers": ["newsletter", "subscribers", "مشتركين", "النشرة"],
  "nav.coupons": ["coupon", "discount code", "promo code", "كوبون", "كود خصم"],
  "nav.automaticDiscounts": ["discount", "sale", "خصم", "تخفيض"],
  "nav.marketingTools": ["offers", "sales", "upsell", "cross-sell", "downsell", "bundles", "quantity offers", "sales pop-up", "countdown", "trust badges", "size chart", "qr", "بيع", "مبيعات", "دليل المقاسات", "شارات الثقة", "العد التنازلي", "عروض", "حزم", "عروض الكمية"],
  "nav.emailCampaigns": ["email", "campaigns", "البريد", "حملات"],
  "nav.affiliates": ["affiliate", "commission", "referral", "influencer", "marketer", "مسوق", "مسوقين", "عمولة", "أفلييت"],
  "nav.catalogShare": ["catalog", "pdf", "whatsapp", "كتالوج", "واتساب"],
  "nav.tracking": ["pixel", "facebook pixel", "meta", "tiktok", "google analytics", "gtm", "search console", "conversions api", "product feed", "بيكسل", "فيسبوك", "تتبع"],
  "nav.reports": ["reports", "sales", "analytics", "statement", "payment methods", "تقارير", "مبيعات", "كشف حساب", "طرق الدفع"],
  "nav.storeAnalytics": ["visits", "visitors", "traffic", "conversion", "زيارات", "زوار", "معدل التحويل"],
  "nav.reportProducts": ["best sellers", "products report", "الأكثر مبيعًا", "تقرير المنتجات"],
  "nav.reportChannels": ["sources", "social", "ads", "utm", "مصادر", "إعلانات"],
  "nav.reportExpenses": ["expenses", "costs", "profit", "مصروفات", "تكاليف", "ربح"],
  "nav.websiteBuilder": ["editor", "design", "drag & drop", "محرر", "تصميم"],
  "nav.templates": ["themes", "theme", "قوالب", "ثيم"],
  "nav.designSystem": ["colors", "fonts", "brand", "loading screen", "loading bar", "top loader", "ألوان", "خطوط", "شاشة التحميل", "شريط التحميل"],
  "nav.pages": ["pages", "menu", "navbar", "header", "footer", "الصفحات", "القائمة"],
  "nav.domain": ["domain", "custom domain", "buy domain", "dns", "website address", "link", "url", "دومين", "نطاق", "رابط المتجر"],
  "nav.apps": ["app center", "integrations", "round prices", "تطبيقات", "تقريب الأسعار"],
  "nav.settingsGroup": ["settings", "general", "إعدادات"],
  "nav.wallet": ["balance", "top up", "money", "رصيد", "شحن المحفظة"],
  "nav.transactions": ["history", "fees", "حركة", "رسوم"],
  "nav.planUsage": ["plan", "pro", "subscription", "باقة", "اشتراك"],
  "nav.earn": ["affiliate", "referral", "invite", "عمولة", "دعوة"],
  "nav.freelancers": ["freelancer", "services", "designer", "ads", "media buyer", "marketing", "خدمات", "مستقل", "مصمم", "إعلانات", "ميديا بايرز", "تسويق"],
  "nav.help": ["support", "faq", "مساعدة", "دعم"],
  "nav.myStores": ["stores", "new store", "متاجر", "متجر جديد"],
  "settings.general": ["store name", "logo", "phone", "currency", "اسم المتجر", "شعار", "هاتف", "عملة"],
  "settings.plan": ["plan", "pro", "subscription", "باقة", "اشتراك"],
  "settings.billing": ["billing", "invoice", "renew", "receipt", "فواتير", "فاتورة", "تجديد"],
  "settings.contact": ["phone", "whatsapp", "email", "هاتف", "واتساب", "البريد الإلكتروني", "تواصل"],
  "settings.policies": ["policy", "returns", "refund", "privacy", "terms", "سياسة", "الاسترجاع", "الاستبدال", "الخصوصية"],
  "settings.languages": ["language", "english", "arabic", "لغة", "إنجليزي", "عربي"],
  "settings.payments": ["payment", "pay", "card", "cash on delivery", "instapay", "paymob", "kashier", "دفع", "بطاقة", "الدفع عند الاستلام"],
  "settings.checkout": ["checkout", "thank you", "order form", "صفحة الشكر", "نموذج الطلب"],
  "settings.delivery": ["shipping", "delivery", "delivery prices", "shipping companies", "bosta", "zones", "free shipping", "شحن", "توصيل", "أسعار الشحن", "شركات الشحن", "بوسطة", "مناطق", "شحن مجاني"],
  "settings.protection": ["fake orders", "block", "spam", "حماية", "طلبات وهمية", "حظر"],
  "settings.seo": ["seo", "google", "search", "جوجل", "محركات البحث"],
  "settings.social": ["facebook", "instagram", "tiktok", "social", "فيسبوك", "انستجرام", "تيك توك"],
  "settings.storeApp": ["app", "android", "تطبيق"],
  "settings.phoneAlerts": ["notifications", "push", "alerts", "إشعارات", "تنبيهات"],
  "settings.trash": ["trash", "deleted", "restore", "محذوفات", "استرجاع"],
  "settings.developers": ["developers", "مطورون"],
  "settings.connectAi": ["ai", "mcp", "claude", "chatgpt", "cursor", "ذكاء اصطناعي", "كلود", "مساعد"],
  "settings.apiKeys": ["api", "webhook", "developer", "مطور", "مفتاح"],
  "nav.profileAccount": ["profile", "account", "email", "الملف الشخصي", "حسابي"],
  "nav.deleteAccount": ["delete account", "close account", "remove account", "حذف الحساب", "إغلاق الحساب"],
};

const keywordsOf = (label: PaletteLabel) =>
  KEYWORDS[`${label.ns === "nav" ? "nav" : "settings"}.${label.key}`] ?? [];

/**
 * Pages that open from another page, not from a menu (the wallet page, the blog page, the
 * store switcher). Store-scoped ones are filled with the selected store.
 */
const EXTRA_PAGES: { href: string; key: NavKey; section?: NavKey; icon: LucideIcon; feature?: NavFeature }[] = [
  { href: "/wallet/transactions", key: "transactions", section: "wallet", icon: ReceiptText },
  // Opens from "Edit website" on the overview (owner, 2026-12-31).
  { href: "/stores/[storeId]/editor", key: "websiteBuilder", section: "websiteContent", icon: LayoutTemplate, feature: "storeBuilder" },
  { href: "/stores/[storeId]/website/blog/categories", key: "blogCategories", section: "websiteContent", icon: FolderTree, feature: "storeBuilder" },
  // A marketing tool with a page of its own (F-193).
  { href: "/stores/[storeId]/marketing/discounts", key: "automaticDiscounts", section: "marketing", icon: Percent },
  { href: "/stores", key: "myStores", icon: Store },
  { href: "/settings/account", key: "profileAccount", icon: UserCog },
  // On the profile page; Google Play needs it easy to find in the app (F-140).
  { href: "/settings/account/delete", key: "deleteAccount", icon: UserX },
];

/** Sections of General and the Developers tabs: not in the menu, but found by their names. */
const EXTRA_SETTINGS: { key: SettingsPartKey; path: string; icon: LucideIcon }[] = [
  { key: "contact", path: "#contact", icon: Headphones },
  { key: "social", path: "#social", icon: Share2 },
  { key: "languages", path: "#languages", icon: Languages },
  { key: "policies", path: "#policies", icon: FileCheck },
  { key: "connectAi", path: "/connect-ai", icon: Bot },
  { key: "apiKeys", path: "/api-keys", icon: KeyRound },
];

/**
 * Every page the command palette lists, in menu order: the sidebar (same feature rules and the
 * selected store, via resolveSidebar), then the Store settings menu (STORE_SETTINGS_MENU), then
 * the few pages that open from another page. Store-scoped pages are dropped when the seller has
 * no store. A page reached from two menus is listed once; the other label becomes an alias.
 */
export function buildPalettePages(
  { storeId, features }: { storeId: string | null; features: PaletteFeatures },
  config: NavEntry[] = SIDEBAR_CONFIG,
): PalettePage[] {
  const pages: PalettePage[] = [];
  const indexByHref = new Map<string, number>();
  const add = (page: Omit<PalettePage, "keywords" | "aliases">) => {
    const index = indexByHref.get(page.href);
    if (index !== undefined) {
      const existing = pages[index]!;
      pages[index] = { ...existing, keywords: [...existing.keywords, ...keywordsOf(page.label)], aliases: [...existing.aliases, page.label] };
      return;
    }
    indexByHref.set(page.href, pages.length);
    pages.push({ ...page, keywords: keywordsOf(page.label), aliases: [] });
  };

  for (const entry of resolveSidebar(config, { storeId, features })) {
    if (entry.kind === "divider") continue;
    if (entry.kind === "link") {
      add({ href: entry.href, label: nav(entry.key), icon: entry.icon ?? Lightbulb, ...(entry.newTab ? { newTab: true } : {}) });
      continue;
    }
    for (const item of entry.items) {
      if (item.disabled) continue;
      add({ href: item.href, label: nav(item.key), section: nav(entry.key), icon: PAGE_ICONS[item.key] ?? entry.icon });
    }
  }

  if (storeId) {
    for (const group of STORE_SETTINGS_MENU) {
      for (const item of group.items) {
        if (item.requiresPhoneAlerts && !features.phoneAlerts) continue;
        add({
          href: item.href ?? `/stores/${storeId}/settings${item.path}`,
          label: settingsLabel(item.key),
          section: nav("settingsGroup"),
          icon: item.icon,
        });
      }
    }
    for (const { key, path, icon } of EXTRA_SETTINGS) {
      add({ href: `/stores/${storeId}/settings${path}`, label: settingsLabel(key), section: nav("settingsGroup"), icon });
    }
  }

  for (const extra of EXTRA_PAGES) {
    if (extra.feature && !features[extra.feature]) continue;
    const href = fillStoreHref(extra.href, storeId);
    if (!href) continue;
    add({ href, label: nav(extra.key), ...(extra.section ? { section: nav(extra.section) } : {}), icon: extra.icon });
  }

  return pages;
}
