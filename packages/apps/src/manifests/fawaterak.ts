import { defineApp } from "../manifest";

/** F-209: the seller's own Fawaterak account (keys encrypted); one card gateway per store. */
export default defineApp({
  id: "fawaterak",
  slug: "fawaterak",
  kind: "integration",
  category: "payments",
  mechanism: "gateway",
  name: { ar: "فواتيرك", en: "Fawaterak" },
  vendor: { ar: "Fawaterak", en: "Fawaterak" },
  summary: {
    ar: "الدفع بالبطاقات وفوري في متجرك، وتصل الأموال مباشرة إلى حسابك في فواتيرك.",
    en: "Card and Fawry payments on your store, paid straight to your own Fawaterak account.",
  },
  description: {
    ar: "اربط حسابك في فواتيرك بمفاتيحه، ويدفع عملاؤك بالوسائل المفعّلة في حسابك. تصل الأموال إلى حسابك في فواتيرك مباشرة، وتخصم فواتيرك رسومها هناك. يربط كل متجر بوابة دفع واحدة.",
    en: "Connect your Fawaterak account with its keys, and your customers pay with the methods your account has. The money goes straight to your Fawaterak account, and Fawaterak takes its fees there. A store connects one gateway.",
  },
  highlights: [
    { ar: "بطاقات وفوري", en: "Cards and Fawry" },
    { ar: "الأموال لحسابك مباشرة", en: "Paid straight to your account" },
    { ar: "وضع تجربة قبل التشغيل", en: "Test mode before going live" },
  ],
  keywords: ["Fawaterak", "Fawaterk", "card", "Fawry", "payment gateway"],
  icon: { background: "#0E7490", foreground: "#FFFFFF" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "gateway",
  surfaces: ["storefront.checkout", "payments"],
  internal: { provider: "fawaterak" },
});
