import { defineApp } from "../manifest";

/** Online store › Forms, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "forms",
  slug: "forms",
  kind: "app",
  category: "storefront",
  mechanism: "widget",
  name: { ar: "النماذج", en: "Forms" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "استقبل رسائل الزوار وحجوزاتهم وطلبات الأسعار من متجرك.", en: "Get messages, bookings and quote requests from your store." },
  description: { ar: "أنشئ نموذج تواصل أو حجز أو طلب سعر، واختر حقوله، وأضفه إلى أي صفحة في متجرك. تصلك الردود في قائمة واحدة في لوحة التحكم، وتنزّلها ملفًا يُفتح في Excel.", en: "Make a contact, booking or quote form, choose its fields, and add it to any page of your store. The answers arrive in one list in your dashboard, and you can download them as a file that opens in Excel." },
  highlights: [
    { ar: "نماذج جاهزة تبدأ منها", en: "Ready-made forms to start from" },
    { ar: "حقول تختارها وترتّبها", en: "Fields you choose and order" },
    { ar: "تنزيل الردود", en: "Download the answers" },
  ],
  keywords: ["forms", "contact form", "booking", "quote", "leads", "survey", "form builder", "namazeg"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "forms",
  surfaces: [],
});
