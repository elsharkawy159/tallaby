import { defineApp } from "../manifest";

/** The COD deposit (F-21) in Store settings › Payment methods, listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "cod_deposit",
  slug: "cod-deposit",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "العربون", en: "Deposit" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اطلب جزءًا من المبلغ مقدمًا على الدفع عند الاستلام.", en: "Ask for part of the money upfront on cash on delivery." },
  description: { ar: "اطلب من العميل الذي يختار الدفع عند الاستلام أن يدفع جزءًا من المبلغ أولًا، والباقي عند وصول الطلب. اختر نسبة أو مبلغًا ثابتًا، والأماكن، وقيمة الطلب التي يبدأ منها. يُلغى الطلب تلقائيًا إذا لم يُدفع العربون خلال 48 ساعة.", en: "Ask customers who choose cash on delivery to pay part of the money first, and the rest when the order arrives. Choose a share or a fixed amount, the places, and the order total it starts from. The order is cancelled by itself if the deposit isn't paid within 48 hours." },
  highlights: [
    { ar: "نسبة أو مبلغ ثابت", en: "A share or a fixed amount" },
    { ar: "لأماكن معيّنة أو للكل", en: "For certain places or everywhere" },
    { ar: "إلغاء تلقائي بعد 48 ساعة", en: "Cancelled by itself after 48 hours" },
  ],
  keywords: ["deposit", "cod deposit", "cash on delivery", "upfront payment", "fake orders", "arboon", "3arboon"],
  icon: { background: "#FFF4DE", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "cod_deposit",
  surfaces: [],
});
