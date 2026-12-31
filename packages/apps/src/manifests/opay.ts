import { defineApp } from "../manifest";

/** F-209: the seller's own OPay account (keys encrypted); one card gateway per store. */
export default defineApp({
  id: "opay",
  slug: "opay",
  kind: "integration",
  category: "payments",
  mechanism: "gateway",
  name: { ar: "أوباي", en: "OPay" },
  vendor: { ar: "OPay", en: "OPay" },
  summary: {
    ar: "الدفع بالبطاقات والمحافظ الإلكترونية في متجرك، وتصل الأموال مباشرة إلى حسابك في أوباي.",
    en: "Card and mobile wallet payments on your store, paid straight to your own OPay account.",
  },
  description: {
    ar: "اربط حسابك في أوباي بمفاتيحه، ويدفع عملاؤك بالوسائل المفعّلة في حسابك. تصل الأموال إلى حسابك في أوباي مباشرة، وتخصم أوباي رسومها هناك. يربط كل متجر بوابة دفع واحدة.",
    en: "Connect your OPay account with its keys, and your customers pay with the methods your account has. The money goes straight to your OPay account, and OPay takes its fees there. A store connects one gateway.",
  },
  highlights: [
    { ar: "بطاقات ومحافظ", en: "Cards and wallets" },
    { ar: "الأموال لحسابك مباشرة", en: "Paid straight to your account" },
    { ar: "وضع تجربة قبل التشغيل", en: "Test mode before going live" },
  ],
  keywords: ["OPay", "card", "wallet", "payment gateway"],
  icon: { background: "#047857", foreground: "#FFFFFF" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "gateway",
  surfaces: ["storefront.checkout", "payments"],
  internal: { provider: "opay" },
});
