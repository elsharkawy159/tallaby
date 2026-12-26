import { defineApp } from "../manifest";

/** Products › edit a product › Inventory & variants, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "pre_order",
  slug: "pre-order",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "الحجز المسبق", en: "Pre-order" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "استقبل الطلبات على منتج قبل وصوله إليك.", en: "Take orders for a product before it reaches you." },
  description: { ar: "فعّل الحجز المسبق على أي منتج لم يصل بعد. يرى العميل أنه حجز مسبق، وموعد وصوله إذا حددته: يومًا ثابتًا أو عددًا من الأيام بعد الطلب.", en: "Turn on pre-order for any product that hasn't arrived yet. Customers see that it's a pre-order, and when it arrives if you set that: a fixed day, or a number of days after the order." },
  highlights: [
    { ar: "يوم ثابت أو أيام بعد الطلب", en: "A fixed day, or days after the order" },
    { ar: "يظهر في صفحة المنتج والطلب", en: "Shows on the product page and the order" },
  ],
  keywords: ["pre-order", "preorder", "coming soon", "backorder", "hagz"],
  icon: { background: "#F1EAFB", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "pre_order",
  surfaces: ["storefront.product_page"],
});
