import { defineApp } from "../manifest";

/** Store settings › Phone alerts, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "phone_alerts",
  slug: "phone-alerts",
  kind: "app",
  category: "orders",
  mechanism: "notifications",
  name: { ar: "تنبيهات الهاتف", en: "Phone alerts" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "تنبيه على هاتفك مع كل طلب جديد، حتى لو كانت اللوحة مغلقة.", en: "An alert on your phone for every new order, even with the dashboard closed." },
  description: { ar: "فعّل التنبيهات على هاتفك أو حاسوبك لتعرف بكل طلب جديد فورًا. اختر ما يصلك: الطلبات الجديدة، ومشاكل الطلبات، والمخزون القليل، والمحفظة.", en: "Turn on alerts on your phone or computer to know about every new order right away. Choose what reaches you: new orders, order problems, low stock and the wallet." },
  highlights: [
    { ar: "تعمل على كل جهاز تفعّلها عليه", en: "Works on each device you turn it on for" },
    { ar: "تختار ما يصلك", en: "You choose what reaches you" },
  ],
  keywords: ["notifications", "push", "alerts", "new order", "sound", "ish3arat"],
  icon: { background: "#FDEDE8", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "phone_alerts",
  surfaces: ["orders"],
});
