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
  description: { ar: "اطلب من العميل الذي يختار الدفع عند الاستلام أن يدفع جزءًا من المبلغ أولًا، والباقي عند وصول الطلب. اختر نسبة أو مبلغًا ثابتًا، والأماكن، وقيمة الطلب التي يبدأ منها. إذا لم يُدفع العربون، ينتظر الطلب حتى تلغيه أنت.", en: "Ask customers who choose cash on delivery to pay part of the money first, and the rest when the order arrives. Choose a share or a fixed amount, the places, and the order total it starts from. If the deposit isn't paid, the order waits until you cancel it." },
  highlights: [
    { ar: "نسبة أو مبلغ ثابت", en: "A share or a fixed amount" },
    { ar: "لأماكن معيّنة أو للكل", en: "For certain places or everywhere" },
    { ar: "أنت من يقرر الإلغاء", en: "You decide when to cancel" },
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
