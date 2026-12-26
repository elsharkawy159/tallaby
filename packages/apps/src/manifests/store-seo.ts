import { defineApp } from "../manifest";

/** Store settings › SEO, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "store_seo",
  slug: "store-seo",
  kind: "app",
  category: "storefront",
  mechanism: "server",
  name: { ar: "تحسين الظهور في البحث", en: "Search listing (SEO)" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اكتب كيف يظهر متجرك في جوجل وعند مشاركة رابطه.", en: "Write how your store shows on Google and when its link is shared." },
  description: { ar: "اكتب عنوان متجرك ووصفه وكلماته المفتاحية، وارفع الصورة التي تظهر عند إرسال رابطه على واتساب وفيسبوك. ترى معاينة قبل الحفظ، وتضبط كل صفحة وحدها.", en: "Write your store's title, description and keywords, and upload the image shown when its link is sent on WhatsApp or Facebook. You see a preview before you save, and can set each page on its own." },
  highlights: [
    { ar: "معاينة نتيجة البحث", en: "A preview of the search result" },
    { ar: "صورة لمشاركة الرابط", en: "An image for shared links" },
    { ar: "إعدادات لكل صفحة", en: "Settings for each page" },
  ],
  keywords: ["seo", "google", "search", "meta tags", "keywords", "share image", "open graph"],
  icon: { background: "#FFF4DE", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "store_seo",
  surfaces: [],
});
