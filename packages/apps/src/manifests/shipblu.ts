import { defineApp } from "../manifest";

/** F-210: the seller's own ShipBlu API key (encrypted); shipments, labels and status updates. */
export default defineApp({
  id: "shipblu",
  slug: "shipblu",
  kind: "integration",
  category: "shipping",
  mechanism: "carrier",
  name: { ar: "شيب بلو", en: "ShipBlu" },
  vendor: { ar: "ShipBlu", en: "ShipBlu" },
  summary: {
    ar: "أرسل طلبات متجرك إلى شيب بلو من صفحة الطلبات، وتتحدّث حالة الشحنة وحدها.",
    en: "Send your store's orders to ShipBlu from the Orders page. Tracking updates come back by themselves.",
  },
  description: {
    ar: "اربط حسابك في شيب بلو بمفتاح الـ API، ثم أرسل أي طلب داخل مصر واختر منطقته واطبع البوليصة من صفحة الطلبات. رسوم الشحن تدفعها لشيب بلو على حسابك عندهم.",
    en: "Connect your ShipBlu account with its API key, then send any order inside Egypt, choose its area and print the label from the Orders page. You pay shipping fees to ShipBlu on your own account.",
  },
  highlights: [
    { ar: "أرسل الطلب من صفحة الطلبات", en: "Ship from the Orders page" },
    { ar: "تحديثات التتبع ترجع وحدها", en: "Tracking updates come back by themselves" },
    { ar: "بوليصة الشحن جاهزة للطباعة", en: "Labels ready to print" },
  ],
  keywords: ["ShipBlu", "shipping", "courier", "delivery"],
  icon: { background: "#1D4ED8", foreground: "#FFFFFF" },
  screenshots: [],
  pricing: { model: "free" },
  providerFees: true,
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "connect",
  settingsRoute: "shipblu",
  surfaces: ["orders", "shipping"],
  internal: { provider: "shipblu" },
});
