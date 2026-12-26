import { defineApp } from "../manifest";

/** Store settings › Delivery prices › Price rules, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "delivery_rules",
  slug: "delivery-rules",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "قواعد سعر التوصيل", en: "Delivery price rules" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "غيّر سعر التوصيل حسب عدد القطع أو الوزن أو المنطقة.", en: "Change the delivery price by items, weight or area." },
  description: { ar: "اكتب قاعدة مثل: إذا كان عدد القطع 5 أو أكثر، أضف 20 جنيه. اختر الشرط من القطع أو الوزن أو مبلغ الطلب أو الأقسام أو المنطقة أو الدفع عند الاستلام، ثم زد السعر أو خفّضه أو اجعله مجانيًا.", en: "Write a rule such as: if items are 5 or more, add EGP 20. Pick the condition from items, weight, order amount, categories, area or cash on delivery, then raise the price, lower it or make it free." },
  highlights: [
    { ar: "شروط بالوزن والقطع والمنطقة", en: "Conditions by weight, items and area" },
    { ar: "رسوم للدفع عند الاستلام", en: "A cash on delivery fee" },
    { ar: "أقل وأعلى سعر للتوصيل", en: "A lowest and highest delivery price" },
  ],
  keywords: ["shipping rules", "delivery rates", "weight", "cod fee", "shipping rates", "table rates"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "delivery_rules",
  surfaces: ["storefront.checkout"],
});
