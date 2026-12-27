import { defineApp } from "../manifest";

/**
 * Paid cart reminders by email (ROADMAP.md F-158), the twin of
 * `cart_reminders_whatsapp`: same settings, same price. "Coming soon" until
 * the owner turns it on in Admin. Charged when an email is sent.
 */
export default defineApp({
  id: "cart_reminders_email",
  slug: "cart-reminders-email",
  kind: "app",
  category: "marketing",
  mechanism: "notifications",
  name: { ar: "تذكير السلة بالبريد الإلكتروني", en: "Cart reminders by email" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "رسالة تلقائية بالبريد الإلكتروني لمن بدأ الطلب ولم يكمله، ومعها زر يعيد فتح سلته.", en: "An automatic email to customers who started an order and didn't finish, with a button that reopens their cart." },
  description: { ar: "عندما يضيف العميل عنوانه وبريده الإلكتروني في صفحة الدفع بمتجرك ثم يغادر دون أن يطلب، تصله رسالة بشعار متجرك وألوانه، فيها المنتجات التي اختارها وزر يعيد فتح سلته. أنت تختار بعد كم ساعة تُرسل الرسالة، وكم مرة، وكم رسالة في اليوم. تُرسل الرسائل من ١٠ صباحًا إلى ٩ مساءً. تدفع من محفظتك عن كل رسالة أُرسلت.", en: "When a customer adds their address and email on your store's checkout and leaves without ordering, they get an email with your store's logo and colours, the products they chose and a button that reopens their cart. You choose how many hours to wait, how many times to remind them and how many emails go out a day. Emails go out from 10 am to 9 pm. You pay from your wallet for each email sent." },
  highlights: [
    { ar: "تختار متى تُرسل الرسالة: بعد ساعة أو حتى ٢٤ ساعة", en: "You choose when it is sent: after 1 hour, up to 24" },
    { ar: "حد يومي وحد إجمالي يضبطان ما تدفعه", en: "A daily and an overall limit keep the cost under control" },
    { ar: "تتوقف الرسائل عندما يطلب العميل", en: "Reminders stop once the customer orders" },
    { ar: "بشعار متجرك وألوانه", en: "With your store's logo and colours" },
  ],
  keywords: ["abandoned cart", "cart recovery", "reminder", "email", "recover"],
  icon: { background: "#EAF1FE", foreground: "#2F6BD8" },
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
