import { defineApp } from "../manifest";

/** The product form's Customer requirements (F-91), listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "customer_requirements",
  slug: "customer-requirements",
  kind: "app",
  category: "storefront",
  mechanism: "widget",
  name: { ar: "مطلوب من العميل", en: "Customer requirements" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اطلب من العميل اسمًا للطباعة أو صورة أو اختيارًا مع المنتج.", en: "Ask customers for a name to print, a photo or a choice with a product." },
  description: { ar: "أضف إلى صفحة المنتج حقولًا يملؤها العميل قبل الشراء: نص أو رفع صورة أو قائمة اختيارات، بسعر إضافي إن أردت. يناسب المنتجات المطبوعة واليدوية، وترى الإجابات والصور في تفاصيل الطلب.", en: "Add fields to the product page that customers fill in before buying: text, a photo upload or a choice list, at an extra price if you want. It suits printed and handmade products, and you see the answers and photos in the order's details." },
  highlights: [
    { ar: "نص أو صورة أو قائمة", en: "Text, a photo or a list" },
    { ar: "سعر إضافي إن أردت", en: "An extra price if you want" },
    { ar: "الإجابات في تفاصيل الطلب", en: "Answers in the order's details" },
  ],
  keywords: ["customer requirements", "custom fields", "personalization", "name printing", "photo upload", "product options"],
  icon: { background: "#FDE8E4", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "customer_requirements",
  surfaces: ["storefront.product_page"],
});
