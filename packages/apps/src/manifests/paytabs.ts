import { defineApp } from "../manifest";

/** F-209: the seller's own PayTabs account (keys encrypted); one card gateway per store. */
export default defineApp({
  id: "paytabs",
  slug: "paytabs",
  kind: "integration",
  category: "payments",
  mechanism: "gateway",
  name: { ar: "باي تابس", en: "PayTabs" },
  vendor: { ar: "PayTabs", en: "PayTabs" },
  summary: {
    ar: "الدفع بالبطاقة في متجرك، وتصل الأموال مباشرة إلى حسابك في باي تابس.",
    en: "Card payments on your store, paid straight to your own PayTabs account.",
  },
  description: {
    ar: "اربط حسابك في باي تابس في مصر أو السعودية أو الإمارات، ويدفع عملاؤك بالبطاقة. تصل الأموال إلى حسابك في باي تابس مباشرة، وتخصم باي تابس رسومها هناك. يربط كل متجر بوابة دفع واحدة.",
    en: "Connect your PayTabs account in Egypt, Saudi Arabia or the UAE, and your customers pay by card. The money goes straight to your PayTabs account, and PayTabs takes its fees there. A store connects one gateway.",
  },
  highlights: [
    { ar: "مصر والسعودية والإمارات", en: "Egypt, Saudi Arabia and UAE" },
    { ar: "الأموال لحسابك مباشرة", en: "Paid straight to your account" },
    { ar: "وضع تجربة قبل التشغيل", en: "Test mode before going live" },
  ],
  keywords: ["PayTabs", "card", "payment gateway"],
  icon: { background: "#1F3A5F", foreground: "#FFFFFF", dark: true, image: "/app-logos/paytabs.png" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "gateway",
  surfaces: ["storefront.checkout", "payments"],
  internal: { provider: "paytabs" },
});
