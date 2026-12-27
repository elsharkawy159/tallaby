import { defineApp } from "../manifest";

/**
 * Paid cart reminders on WhatsApp (ROADMAP.md F-158). "Coming soon" until the
 * owner turns it on in Admin › WhatsApp › Cart reminders. Charged when a
 * message is delivered.
 */
export default defineApp({
  id: "cart_reminders_whatsapp",
  slug: "cart-reminders-whatsapp",
  kind: "app",
  category: "marketing",
  mechanism: "notifications",
  name: { ar: "تذكير السلة على واتساب", en: "Cart reminders on WhatsApp" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "رسالة واتساب تلقائية لمن بدأ الطلب ولم يكمله، ومعها زر يعيد فتح سلته.", en: "An automatic WhatsApp message to customers who started an order and didn't finish, with a button that reopens their cart." },
  description: { ar: "عندما يضيف العميل عنوانه في صفحة الدفع بمتجرك ثم يغادر دون أن يطلب، تصله رسالة واتساب فيها اسم متجرك والمنتجات التي اختارها وزر يعيد فتح سلته. أنت تختار بعد كم ساعة تُرسل الرسالة، وكم مرة، وكم رسالة في اليوم. تُرسل الرسائل من ١٠ صباحًا إلى ٩ مساءً، إلى الأرقام المصرية حاليًا. تدفع من محفظتك عن كل رسالة وصلت فقط.", en: "When a customer adds their address on your store's checkout and leaves without ordering, they get a WhatsApp message with your store's name, the products they chose and a button that reopens their cart. You choose how many hours to wait, how many times to remind them and how many messages go out a day. Messages go out from 10 am to 9 pm, to Egyptian numbers for now. You pay from your wallet, only for messages that were delivered." },
  highlights: [
    { ar: "تختار متى تُرسل الرسالة: بعد ساعة أو حتى ٢٤ ساعة", en: "You choose when it is sent: after 1 hour, up to 24" },
    { ar: "حد يومي وحد إجمالي يضبطان ما تدفعه", en: "A daily and an overall limit keep the cost under control" },
    { ar: "تتوقف الرسائل عندما يطلب العميل", en: "Reminders stop once the customer orders" },
    { ar: "تدفع عن الرسائل التي وصلت فقط", en: "You pay only for delivered messages" },
  ],
  keywords: ["abandoned cart", "cart recovery", "reminder", "whatsapp", "recover"],
  icon: { background: "#E7F8EE", foreground: "#25D366" },
  screenshots: [],
  // Owner, 2026-12-27: EGP 6 per message, no monthly fee. The USD price only fills the legacy column.
  pricing: { model: "usage", usdCents: 12, piastres: 600, unit: "message" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "cart_reminders",
  surfaces: ["customer.messages", "storefront.checkout"],
});
