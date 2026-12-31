import { defineApp } from "../manifest";

/** F-209: the seller's own XPay account (keys encrypted); one card gateway per store. */
export default defineApp({
  id: "xpay",
  slug: "xpay",
  kind: "integration",
  category: "payments",
  mechanism: "gateway",
  name: { ar: "إكس باي", en: "XPay" },
  vendor: { ar: "XPay", en: "XPay" },
  summary: {
    ar: "الدفع بالبطاقات وفوري في متجرك، وتصل الأموال مباشرة إلى حسابك في إكس باي.",
    en: "Card and Fawry payments on your store, paid straight to your own XPay account.",
  },
  description: {
    ar: "اربط حسابك في إكس باي بمفتاح واحد، ويدفع عملاؤك بالوسائل المفعّلة في حسابك. تصل الأموال إلى حسابك في إكس باي مباشرة، وتخصم إكس باي رسومها هناك. يربط كل متجر بوابة دفع واحدة.",
    en: "Connect your XPay account with one key, and your customers pay with the methods your account has. The money goes straight to your XPay account, and XPay takes its fees there. A store connects one gateway.",
  },
  highlights: [
    { ar: "مفتاح واحد للربط", en: "One key to connect" },
    { ar: "الأموال لحسابك مباشرة", en: "Paid straight to your account" },
    { ar: "أكثر من عملة", en: "Several currencies" },
  ],
  keywords: ["XPay", "card", "Fawry", "payment gateway"],
  icon: { background: "#111827", foreground: "#FFFFFF" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "gateway",
  surfaces: ["storefront.checkout", "payments"],
  internal: { provider: "xpay" },
});
