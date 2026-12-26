import { defineApp } from "../manifest";

/**
 * Trust badges (F-124j, 2026-12-26): the seller's own short promises under the
 * buy buttons. Installed through `store_app_installs`; settings in
 * `stores.settings.trustBadges` (`@workspace/lib/stores/trust-badges`).
 */
export default defineApp({
  id: "trust_badges",
  slug: "trust-badges",
  kind: "app",
  category: "storefront",
  mechanism: "widget",
  name: { ar: "شارات الثقة", en: "Trust badges" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "اعرض وعودك تحت زر الشراء، مثل الدفع عند الاستلام والاستبدال.",
    en: "Show your promises under the buy button, like cash on delivery and exchanges.",
  },
  description: {
    ar: "أضف حتى أربع جمل قصيرة بأيقونات تحت أزرار الشراء في كل صفحات المنتجات، ليطمئن العميل قبل أن يطلب. اختر من الجمل الجاهزة أو اكتب جملك، بالعربية والإنجليزية.",
    en: "Add up to four short lines with icons under the buy buttons on every product page, so shoppers feel safe before they order. Pick ready lines or write your own, in Arabic and English.",
  },
  highlights: [
    { ar: "حتى أربع جمل بأيقونات", en: "Up to four lines with icons" },
    { ar: "جمل جاهزة تعدّلها كما تريد", en: "Ready lines you can edit" },
    { ar: "بألوان متجرك", en: "In your store's colors" },
  ],
  keywords: ["trust badges", "guarantee", "secure checkout", "icons", "promises", "thiqa"],
  icon: { background: "#E6F4F1", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "trust_badges",
  surfaces: ["storefront.product_page"],
});
