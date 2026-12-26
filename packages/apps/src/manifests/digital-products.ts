import { defineApp } from "../manifest";

/** Products › Add new product, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "digital_products",
  slug: "digital-products",
  kind: "app",
  category: "storefront",
  mechanism: "server",
  name: { ar: "المنتجات الرقمية", en: "Digital products" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "بع الكتب والتصاميم والملفات التي يحمّلها العميل بعد الدفع.", en: "Sell books, designs and files customers download after paying." },
  description: { ar: "ارفع ملفات المنتج، ويستلم العميل رابط التحميل بعد تأكيد الدفع. لا يحتاج المنتج إلى شحن أو مخزون. الدفع عند الاستلام غير متاح لهذه المنتجات، ففعّل طريقة دفع أخرى.", en: "Upload the product's files, and the customer gets a download link once the payment is confirmed. No shipping or stock needed. Cash on delivery doesn't work for these products, so turn on another payment method." },
  highlights: [
    { ar: "حتى 10 ملفات لكل منتج", en: "Up to 10 files per product" },
    { ar: "رابط تحميل خاص بكل طلب", en: "A download link for each order" },
    { ar: "بدون شحن أو مخزون", en: "No shipping or stock" },
  ],
  keywords: ["digital products", "digital downloads", "ebook", "files", "courses", "pdf"],
  icon: { background: "#E6F4F1", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "digital_products",
  surfaces: ["storefront.product_page", "orders"],
});
