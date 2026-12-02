import { defineApp } from "../manifest";

/**
 * F-109: automatic order confirmation on WhatsApp from Tallaby's official
 * number (docs/whatsapp.md). On for every store by default (0180
 * `stores_default_on` true, owner 2026-12-02); a seller can remove it any time.
 * Free for now (D3). The truth for "on" is `store_whatsapp_settings.enabled`
 * (0180), not `store_app_installs`: the App Center's install and remove write
 * that row (`setStoreWhatsAppEnabled`), and its installed state is read from it
 * (no row = the admin default).
 */
export default defineApp({
  id: "whatsapp",
  slug: "whatsapp",
  kind: "app",
  category: "messaging",
  mechanism: "notifications",
  name: { ar: "تأكيد الطلب على واتساب", en: "WhatsApp order confirmation" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "يصل لعميلك تلقائيًا طلب تأكيد على واتساب عند كل طلب جديد. مجاني حاليًا.",
    en: "Your customer automatically gets a WhatsApp message to confirm each new order. Free for now.",
  },
  description: {
    ar: "عند وصول طلب جديد، يصل لعميلك تلقائيًا رسالة على واتساب من رقم طلبي الرسمي باسم متجرك، فيها تفاصيل الطلب وزران. زر «تأكيد الطلب» يؤكد الطلب. زر «إلغاء الطلب» يلغيه ما دام لم يُؤكَّد بعد. تصل الرسالة فقط للعملاء الذين وافقوا عند إتمام الطلب. التطبيق مفعّل في كل متجر، ويمكنك إزالته متى شئت. مجاني حاليًا.",
    en: "When a new order comes in, your customer automatically gets a WhatsApp message from Tallaby's official number, in your store's name, with the order details and two buttons. \"Confirm order\" confirms it. \"Cancel order\" cancels it while it's still pending. Only customers who agreed at checkout get the message. The app is on for every store, and you can remove it any time. Free for now.",
  },
  highlights: [
    { ar: "رسالة تلقائية عند كل طلب جديد", en: "An automatic message for every new order" },
    { ar: "العميل يؤكد طلبه أو يلغيه بزر", en: "Customers confirm or cancel with one tap" },
    { ar: "من رقم طلبي الرسمي وباسم متجرك", en: "From Tallaby's official number, in your store's name" },
    { ar: "مفعّل تلقائيًا، ويمكنك إزالته متى شئت", en: "On by default, remove it any time" },
    { ar: "مجاني حاليًا", en: "Free for now" },
  ],
  keywords: ["whatsapp", "order confirmation", "confirm order", "cancel order", "cod", "messages"],
  icon: { background: "#25D366", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "whatsapp",
  surfaces: ["customer.messages", "orders", "storefront.checkout"],
});
