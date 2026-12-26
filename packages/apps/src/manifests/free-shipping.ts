import { defineApp } from "../manifest";

/** Store settings › Delivery prices › Free delivery, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "free_shipping",
  slug: "free-shipping",
  kind: "app",
  category: "marketing",
  mechanism: "server",
  name: { ar: "التوصيل المجاني", en: "Free delivery" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اجعل التوصيل مجانيًا فوق مبلغ تحدده ليشتري العميل أكثر.", en: "Make delivery free over an amount, so customers buy more." },
  description: { ar: "حدّد مبلغًا يصبح التوصيل بعده مجانيًا، أو اجعله مجانيًا لكل الطلبات. يمكن أن يكون لكل منطقة توصيل مبلغها. تدفع أنت تكلفة توصيل هذه الطلبات.", en: "Set an amount that makes delivery free, or make it free on every order. Each delivery area can have its own amount. You pay for the delivery of these orders." },
  highlights: [
    { ar: "مجاني فوق مبلغ أو لكل الطلبات", en: "Free over an amount, or on every order" },
    { ar: "مبلغ خاص لكل منطقة", en: "Its own amount for each area" },
  ],
  keywords: ["free shipping", "free delivery", "shipping threshold", "free shipping bar", "shahn magany"],
  icon: { background: "#E3F5E7", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "free_shipping",
  surfaces: ["storefront.checkout"],
});
