import { defineApp } from "../manifest";

/** Store settings › Staff, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "staff",
  slug: "staff",
  kind: "app",
  category: "orders",
  mechanism: "account",
  name: { ar: "الفريق", en: "Staff" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "أضف من يساعدك في المتجر، ولكل شخص دوره ودخوله.", en: "Add people who help run your store, each with a role and sign-in." },
  description: { ar: "أضف شخصًا ببريده الإلكتروني واختر دوره: مدير، أو طلبات، أو منتجات، أو موقع. يرى كل شخص ما يسمح به دوره فقط، وتبقى المحفظة وطرق الدفع معك وحدك.", en: "Add a person by email and pick a role: manager, orders, products or website. Everyone sees only what their role allows, and the wallet and payment methods stay with you alone." },
  highlights: [
    { ar: "أربعة أدوار جاهزة", en: "Four ready roles" },
    { ar: "المحفظة والدفع لك وحدك", en: "The wallet and payments stay with you" },
    { ar: "إزالة أي شخص في أي وقت", en: "Remove anyone at any time" },
  ],
  keywords: ["staff", "team", "permissions", "roles", "employees", "users", "moshrefeen"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "staff",
  surfaces: [],
});
