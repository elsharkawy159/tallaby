import { defineApp } from "../manifest";

/** F-17: API keys (`agent_grants`, client kind `pat`) and webhooks (`store_webhooks`, 0198) of one store. */
export default defineApp({
  id: "developer_api",
  slug: "developer-api",
  kind: "app",
  category: "ai",
  mechanism: "server",
  name: { ar: "API و Webhooks", en: "API and webhooks" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "اربط متجرك بلوحة تحكم خاصة بك أو بأي برنامج يعمل عليه مبرمجك.",
    en: "Connect your store to your own dashboard, or to any program your developer builds.",
  },
  description: {
    ar: "أنشئ مفتاح API ليقرأ مبرمجك بيانات متجرك ويعدّلها من برنامجه، وأضف Webhook ليصله كل طلب جديد فور تسجيله. أنت تختار صلاحيات كل مفتاح، ويمكنك إيقافه متى شئت.",
    en: "Create an API key so your developer's program can read and change your store's data, and add a webhook so it hears about each new order right away. You choose what each key may do, and you can stop it at any time.",
  },
  highlights: [
    { ar: "المنتجات والمخزون والطلبات والكوبونات في برنامجك", en: "Products, stock, orders and coupons in your own program" },
    { ar: "بيانات العملاء مخفية إلا إذا سمحت بها", en: "Customer details stay hidden unless you allow them" },
    { ar: "كل مفتاح لمتجر واحد، وتوقفه بضغطة", en: "Each key is for one store, and you stop it in one click" },
  ],
  keywords: ["API", "REST", "webhook", "developer", "مبرمج", "مطور", "ويب هوك", "ربط"],
  icon: { background: "#0D3743", foreground: "#8FD9CB", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "developer_api",
  surfaces: ["orders", "server.events"],
});
