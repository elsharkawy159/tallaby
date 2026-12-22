import { defineApp } from "../manifest";

/**
 * Customer order emails (F-63, F-127). Installed on every store by default and
 * free: the order confirmation. The status emails (shipped, delivered,
 * cancelled, refund) are a paid pack, off by default.
 *
 * On/off lives in `store_order_email_settings` (0202, no row = on); a live
 * `store_app_installs` row means the pack is on.
 *
 * Price (checked 2026-12-03): Resend costs $0.0009 an email at most (Pro
 * overage), so an order's four emails cost $0.0036. One cent is the smallest
 * charge the wallet takes.
 */
export default defineApp({
  id: "customer_notifications",
  slug: "customer-notifications",
  kind: "app",
  category: "messaging",
  mechanism: "notifications",
  name: { ar: "إشعارات الطلب للعميل بالبريد", en: "Email customer order notifications" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "يصل لعميلك تأكيد طلبه بالبريد مجانًا. ويمكنك إضافة رسائل حالة الطلب.",
    en: "Your customer gets an order confirmation email for free. You can add order status emails.",
  },
  description: {
    ar: "يصل لعميلك بريد بتأكيد طلبه باسم متجرك، مجانًا. التطبيق مثبّت في كل متجر. ومن إعداداته يمكنك تفعيل رسائل حالة الطلب: الشحن والتسليم والإلغاء والاسترداد، بسعر بسيط لكل طلب. ويمكنك إيقاف الرسائل لعميل معيّن من صفحة العملاء.",
    en: "Your customer gets an email confirming their order, in your store's name, for free. The app is installed on every store. In its settings you can turn on order status emails: shipped, delivered, cancelled and refund, for a small price per order. You can stop messages to one customer from the Customers page.",
  },
  highlights: [
    { ar: "تأكيد الطلب مشمول ومفعّل تلقائيًا", en: "Order confirmation is included and on by default" },
    { ar: "رسائل حالة الطلب اختيارية، بسعر لكل طلب", en: "Order status emails are optional, priced per order" },
    { ar: "باسم متجرك وشعاره", en: "Under your store's name and logo" },
  ],
  keywords: ["email", "notifications", "order confirmation", "order updates", "إيميل"],
  icon: { background: "#145163", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  orderStatusUsdCents: 1,
  orderStatusPiastres: 50,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "order_emails",
  surfaces: ["customer.messages", "orders"],
});
