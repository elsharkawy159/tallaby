import { defineApp } from "../manifest";

/** F-212: labels on the orders that match the seller's rules. Built in; never changes an order. */
export default defineApp({
  id: "order_rules",
  slug: "order-rules",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "قواعد الطلبات", en: "Order rules" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "ميّز الطلبات المهمة بعلامة ملونة تلقائيًا.",
    en: "Mark the orders that matter with a coloured label, automatically.",
  },
  description: {
    ar: "اكتب قاعدة، مثل: إجمالي الطلب 2000 أو أكثر، فتظهر علامتك على كل طلب يطابقها في صفحة الطلبات. لا تغيّر القواعد حالة الطلب، ولا ترسل رسائل إلى العملاء.",
    en: "Write a rule, such as an order total of 2,000 or more, and your label shows on every order that matches it on the Orders page. Rules never change an order's status or message customers.",
  },
  highlights: [
    { ar: "حسب الإجمالي أو عدد القطع", en: "By order total or number of items" },
    { ar: "حسب طريقة الدفع أو المنتج", en: "By payment or product" },
    { ar: "حتى 5 قواعد بألوان مختلفة", en: "Up to 5 rules in different colours" },
  ],
  keywords: ["rules", "label", "tag", "automation", "vip", "orders", "قواعد", "علامة", "تصنيف", "أتمتة"],
  icon: { background: "#145163", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "order_rules",
  surfaces: [],
});
