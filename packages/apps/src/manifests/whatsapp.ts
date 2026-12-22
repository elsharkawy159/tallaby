import { defineApp } from "../manifest";

/**
 * Customer order messages on WhatsApp from Tallaby's official number (F-109,
 * F-127, docs/whatsapp.md). Installed on every store by default and free: the
 * order confirmation. The status messages are a paid pack, off by default.
 *
 * On/off lives in `store_whatsapp_settings.enabled` (0180, no row = the admin
 * default); a live `store_app_installs` row means the pack is on.
 *
 * Price (checked 2026-12-03): Twilio $0.005 + Meta's utility rate for Egypt
 * $0.0036 = $0.0086 a message. The five status messages cost $0.043, so $0.05
 * an order covers them all.
 */
export default defineApp({
  id: "whatsapp",
  slug: "whatsapp",
  kind: "app",
  category: "messaging",
  mechanism: "notifications",
  name: { ar: "إشعارات الطلب للعميل على واتساب", en: "WhatsApp customer order notifications" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "يصل لعميلك تأكيد طلبه على واتساب مجانًا. ويمكنك إضافة رسائل حالة الطلب.",
    en: "Your customer gets an order confirmation on WhatsApp for free. You can add order status messages.",
  },
  description: {
    ar: "مع كل طلب جديد تصل لعميلك رسالة على واتساب من رقم طلبي الرسمي باسم متجرك، فيها تفاصيل الطلب وزر لتأكيده وزر لإلغائه، مجانًا. التطبيق مثبّت في كل متجر. ومن إعداداته يمكنك تفعيل رسائل حالة الطلب: التأكيد والشحن والخروج للتسليم والوصول والإلغاء، بسعر بسيط لكل طلب. ويمكنك إيقاف الرسائل لعميل معيّن من صفحة العملاء.",
    en: "With every new order, your customer gets a WhatsApp message from Tallaby's official number, in your store's name, with the order details and buttons to confirm or cancel it, for free. The app is installed on every store. In its settings you can turn on order status messages: confirmed, shipped, out for delivery, delivered and cancelled, for a small price per order. You can stop messages to one customer from the Customers page.",
  },
  highlights: [
    { ar: "تأكيد الطلب مشمول ومفعّل تلقائيًا", en: "Order confirmation is included and on by default" },
    { ar: "العميل يؤكد طلبه أو يلغيه بزر", en: "Customers confirm or cancel with one tap" },
    { ar: "رسائل حالة الطلب اختيارية، بسعر لكل طلب", en: "Order status messages are optional, priced per order" },
    { ar: "من رقم طلبي الرسمي وباسم متجرك", en: "From Tallaby's official number, in your store's name" },
  ],
  keywords: ["whatsapp", "order confirmation", "confirm order", "cancel order", "order status", "cod", "messages"],
  icon: { background: "#25D366", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  orderStatusUsdCents: 5,
  orderStatusPiastres: 400,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "whatsapp",
  surfaces: ["customer.messages", "orders"],
});
