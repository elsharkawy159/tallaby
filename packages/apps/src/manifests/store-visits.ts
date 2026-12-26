import { defineApp } from "../manifest";

/** Insights › Store visits, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "store_visits",
  slug: "store-visits",
  kind: "app",
  category: "tracking",
  mechanism: "server",
  name: { ar: "زيارات المتجر", en: "Store visits" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اعرف كم شخصًا زار متجرك كل يوم.", en: "See how many people visit your store each day." },
  description: { ar: "تابع زيارات موقع متجرك من لوحة التحكم مباشرة، دون ربط أي أداة. اختر الفترة وشاهد زوار كل يوم. يبدأ العدّ بعد نشر متجرك.", en: "Follow your store website's visits from your dashboard, with no tool to connect. Choose the period and see the visitors of each day. Counting starts once your store is published." },
  highlights: [
    { ar: "بدون ربط أو إعداد", en: "Nothing to connect or set up" },
    { ar: "فترات تختارها", en: "Periods you choose" },
  ],
  keywords: ["analytics", "visits", "traffic", "views", "visitors", "statistics", "zeyarat"],
  icon: { background: "#E3F5E7", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "store_visits",
  surfaces: [],
});
