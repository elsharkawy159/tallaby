import { defineApp } from "../manifest";

/** F-211: what to fix so the store shows better in search. Built in: checked when opened, nothing is stored. */
export default defineApp({
  id: "seo_audit",
  slug: "seo-audit",
  kind: "app",
  category: "marketing",
  mechanism: "server",
  name: { ar: "فحص SEO", en: "SEO audit" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "اعرف ما يقلل ظهور متجرك ومنتجاتك في جوجل، وأصلحه.",
    en: "See what holds your store and products back on Google, and fix it.",
  },
  description: {
    ar: "يفحص إعدادات البحث في متجرك ومنتجاتك المنشورة: الصور والأوصاف والعناوين. وبجانب كل مشكلة زر يفتح مكان إصلاحها.",
    en: "Checks your store's search settings and your published products: photos, descriptions and titles. Each problem has a button that opens the place to fix it.",
  },
  highlights: [
    { ar: "منتجات بلا صور أو وصف", en: "Products with no photos or description" },
    { ar: "عناوين مكررة أو طويلة", en: "Repeated or long titles" },
    { ar: "إعدادات ظهور المتجر في البحث", en: "Your store's search settings" },
  ],
  keywords: ["seo", "google", "search", "audit", "meta", "title", "description", "جوجل", "بحث", "سيو", "تحسين محركات البحث"],
  icon: { background: "#145163", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "seo_audit",
  surfaces: [],
});
