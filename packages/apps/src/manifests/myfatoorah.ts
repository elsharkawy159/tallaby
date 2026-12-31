import { defineApp } from "../manifest";

/** F-209: the seller's own MyFatoorah account (keys encrypted); one card gateway per store. */
export default defineApp({
  id: "myfatoorah",
  slug: "myfatoorah",
  kind: "integration",
  category: "payments",
  mechanism: "gateway",
  name: { ar: "ماي فاتورة", en: "MyFatoorah" },
  vendor: { ar: "MyFatoorah", en: "MyFatoorah" },
  summary: {
    ar: "الدفع بالبطاقة في متجرك، وتصل الأموال مباشرة إلى حسابك المصري في ماي فاتورة.",
    en: "Card payments on your store, paid straight to your own MyFatoorah Egypt account.",
  },
  description: {
    ar: "اربط حسابك المصري في ماي فاتورة بمفاتيحه، ويدفع عملاؤك بالوسائل المفعّلة في حسابك. تصل الأموال إلى حسابك في ماي فاتورة مباشرة، وتخصم ماي فاتورة رسومها هناك. يربط كل متجر بوابة دفع واحدة.",
    en: "Connect your MyFatoorah Egypt account with its keys, and your customers pay with the methods your account has. The money goes straight to your MyFatoorah account, and MyFatoorah takes its fees there. A store connects one gateway.",
  },
  highlights: [
    { ar: "دفع بالبطاقة", en: "Card payments" },
    { ar: "الأموال لحسابك مباشرة", en: "Paid straight to your account" },
    { ar: "وضع تجربة قبل التشغيل", en: "Test mode before going live" },
  ],
  keywords: ["MyFatoorah", "card", "payment gateway"],
  icon: { background: "#1D4ED8", foreground: "#FFFFFF" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "gateway",
  surfaces: ["storefront.checkout", "payments"],
  internal: { provider: "myfatoorah" },
});
