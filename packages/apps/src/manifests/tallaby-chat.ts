import { defineApp } from "../manifest";

/**
 * Tallaby Chat (F-206b): an AI that answers a store's shoppers. Hidden while it
 * is on trial: only stores on the pilot list, with the Admin switch
 * `tallaby_chat` on, see it in their App Center. Settings, answers and chats are
 * in `store_chat_*` (0256, `@workspace/chat-agent`).
 */
export default defineApp({
  id: "tallaby_chat",
  slug: "tallaby-chat",
  kind: "app",
  category: "ai",
  mechanism: "widget",
  name: { ar: "طلبي شات", en: "Tallaby Chat" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "محادثة على موقع متجرك ترد على أسئلة العملاء بالذكاء الاصطناعي، من بيانات متجرك.",
    en: "A chat on your store website where AI answers shoppers' questions from your store's own data.",
  },
  description: {
    ar: "يسأل العميل عن منتج أو عن التوصيل أو الاسترجاع، فيرد عليه الذكاء الاصطناعي من بيانات متجرك، ويعرض له المنتجات المناسبة بسعرها ومخزونها الحالي. أضف أسئلة وأجوبة من عندك، وحدد ما يستخدمه في الرد. وإن لم يعرف الإجابة، يحوّل العميل إلى واتساب متجرك.",
    en: "A shopper asks about a product, delivery or returns, and AI answers from your store's data, showing matching products with their current price and stock. Add your own questions and answers, and choose what it may use. When it doesn't know, it sends the shopper to your store's WhatsApp.",
  },
  highlights: [
    { ar: "يرد بالعربية والإنجليزية في أي وقت", en: "Answers in Arabic and English at any hour" },
    { ar: "السعر والمخزون من متجرك مباشرةً", en: "Prices and stock come straight from your store" },
    { ar: "ترى المحادثات والأسئلة التي لم يعرف إجابتها", en: "See the chats, and the questions it couldn't answer" },
    { ar: "أوقفه مؤقتًا متى شئت", en: "Pause it whenever you like" },
  ],
  keywords: ["AI", "chat", "chatbot", "live chat", "شات", "محادثة", "ذكاء اصطناعي"],
  icon: { background: "#145163", foreground: "#FDAD28", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["basic", "pro"],
  developer: "tallaby",
  status: "live",
  hidden: true,
  installMode: "toggle",
  settingsRoute: "tallaby_chat",
  surfaces: ["storefront.footer", "agent"],
});
