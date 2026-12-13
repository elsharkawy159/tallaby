import { defineApp } from "../manifest";

/** Store settings › Tallaby Souq (F-118), listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "tallaby_souq",
  slug: "tallaby-souq",
  kind: "app",
  category: "marketing",
  mechanism: "feed",
  name: { ar: "سوق طلبي", en: "Tallaby Souq" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اعرض منتجاتك على سوق طلبي بجانب متاجر طلبي الأخرى.", en: "Show your products on Tallaby Souq, next to other Tallaby stores." },
  description: { ar: "سوق طلبي موقع يجمع منتجات متاجر طلبي. ومن يعجبه منتجك يطلبه من متجرك أنت. تظهر منتجاتك تلقائيًا عندما يستوفي متجرك الشروط، ويمكنك أن تخفي أي منتج لا تريده هناك.", en: "Tallaby Souq is a website that brings together products from Tallaby stores. Shoppers who like your product order it from your own store. Your products show by themselves once your store meets the conditions, and you can hide any product you don't want there." },
  highlights: [
    { ar: "تظهر منتجاتك تلقائيًا", en: "Your products show by themselves" },
    { ar: "الطلب يصل إلى متجرك", en: "Orders come to your store" },
    { ar: "اختر المنتجات التي تظهر", en: "Choose which products show" },
  ],
  keywords: ["souq", "souk", "marketplace", "tallaby souq", "listing", "souq.tallaby.com"],
  icon: { background: "#E6F4EA", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "tallaby_souq",
  surfaces: ["catalog.feed"],
});
