import { defineApp } from "../manifest";

/** F-29: Claude, ChatGPT, Cursor … manage the store over MCP. Connections live in `agent_grants` (0133). */
export default defineApp({
  id: "ai_assistants",
  slug: "ai-assistants",
  kind: "app",
  category: "ai",
  mechanism: "agent",
  name: { ar: "مساعدو الذكاء الاصطناعي", en: "AI assistants" },
  vendor: { ar: "Claude · ChatGPT · Cursor", en: "Claude · ChatGPT · Cursor" },
  summary: {
    ar: "أدِر منتجاتك وطلباتك ومخزونك أثناء حديثك مع Claude أو ChatGPT أو Cursor.",
    en: "Manage your products, orders and stock by chatting with Claude, ChatGPT or Cursor.",
  },
  description: {
    ar: "اربط مساعد الذكاء الاصطناعي الذي تستخدمه بحسابك في طلبي، واطلب منه بكلامك أن يضيف منتجات أو يغيّر أسعارًا أو يؤكد طلبات أو يجهّز كوبونًا. لا يرى إلا المتاجر التي تسمح له بها، ولا يصل إلى محفظتك أبدًا، ويمكنك إلغاء الربط في أي وقت.",
    en: "Connect the AI assistant you already use to your Tallaby account and ask it, in your own words, to add products, change prices, confirm orders or make a coupon. It only sees the stores you allow, it never reaches your wallet, and you can disconnect it at any time.",
  },
  highlights: [
    { ar: "يضيف المنتجات ويعدّلها بالعربية والإنجليزية", en: "Adds and edits products in Arabic and English" },
    { ar: "يؤكد الطلبات ويتابع المخزون والكوبونات", en: "Confirms orders and looks after stock and coupons" },
    { ar: "التغيير الكبير يُعرض عليك قبل تنفيذه", en: "A big change is shown to you before it runs" },
    { ar: "ألغِ الربط بضغطة واحدة", en: "Disconnect in one click" },
  ],
  keywords: ["AI", "MCP", "Claude", "ChatGPT", "Cursor"],
  icon: { background: "#1F1A2E", foreground: "#F4B860", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "ai_assistants",
  surfaces: ["agent"],
});
