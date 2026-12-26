import { defineApp } from "../manifest";

/** Store settings › Checkout & thank you, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "checkout_form",
  slug: "checkout-form",
  kind: "app",
  category: "storefront",
  mechanism: "widget",
  name: { ar: "نموذج إتمام الطلب", en: "Checkout form" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اختر ما تسأل العميل عنه في صفحة الطلب.", en: "Choose what you ask customers at checkout." },
  description: { ar: "أضف خانات إلى صفحة الطلب: البريد الإلكتروني، أو رقم هاتف آخر، أو ملاحظات، أو سؤالًا تكتبه بنفسك. اجعل كل خانة اختيارية أو مطلوبة، واكتب رسالة الشكر التي تظهر بعد الطلب.", en: "Add fields to checkout: email, another phone number, notes, or a question you write yourself. Make each one optional or required, and write the thank-you message shown after the order." },
  highlights: [
    { ar: "خانات اختيارية أو مطلوبة", en: "Optional or required fields" },
    { ar: "سؤال تكتبه بنفسك", en: "A question of your own" },
    { ar: "رسالة شكر بعد الطلب", en: "A thank-you message after the order" },
  ],
  keywords: ["checkout", "checkout form", "custom fields", "thank you page", "order notes", "checkout fields"],
  icon: { background: "#E6F4F1", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "checkout_form",
  surfaces: ["storefront.checkout"],
});
