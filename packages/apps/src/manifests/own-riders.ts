import { defineApp } from "../manifest";

/** Orders › Your own riders, listed in the App Center too (F-124i, 2026-12-26). Not in the shipping category: Delivery prices draws a carrier card for each app there. */
export default defineApp({
  id: "own_riders",
  slug: "own-riders",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "مندوبون خاصون", en: "Your own riders" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "أسند الطلبات إلى مندوبيك ليحدّثوا حالتها من هواتفهم.", en: "Assign orders to your riders, who update them from their phones." },
  description: { ar: "إذا كنت توصّل طلباتك بنفسك، فأضف مندوبيك وأسند إليهم الطلبات. يرى كل مندوب توصيلاته ويحدّث حالتها من هاتفه، وتتابع أنت كل الطلبات ومبالغ الدفع عند الاستلام معهم.", en: "If you deliver orders yourself, add your riders and assign them orders. Each rider sees their deliveries and updates them from their phone, while you follow every order and the cash on delivery they hold." },
  highlights: [
    { ar: "المندوب يحدّث الطلب من هاتفه", en: "Riders update orders from their phones" },
    { ar: "متابعة التوصيل في صفحة واحدة", en: "Follow deliveries on one page" },
    { ar: "النقدية مع كل المندوبين", en: "The cash your riders hold" },
  ],
  keywords: ["riders", "couriers", "local delivery", "drivers", "self delivery", "mandoob"],
  icon: { background: "#FFF4DE", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "own_riders",
  surfaces: ["orders", "shipping"],
});
