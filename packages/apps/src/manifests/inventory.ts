import { defineApp } from "../manifest";

/** Products › Inventory (F-10, F-23a back-in-stock alerts), listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "inventory",
  slug: "inventory",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "المخزون", en: "Inventory" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اعرف ما نفد أو قارب على النفاد، وزد الكمية بسرعة.", en: "See what is sold out or running low, and restock fast." },
  description: { ar: "صفحة واحدة لمخزون متجرك: ترى ما نفد أو قارب على النفاد، وتضيف القطع الجديدة بضغطة، وتعرف سبب كل تغيير في الكمية. وعندما ينفد منتج يمكن للعميل أن يترك بريده، فيصله بريد تلقائيًا عند عودته.", en: "One page for your store's stock: see what is sold out or running low, add new units in one click, and see the reason for every change. When a product sells out, customers can leave their email and get one by themselves when it's back." },
  highlights: [
    { ar: "ما نفد أو قارب على النفاد", en: "What is sold out or running low" },
    { ar: "سجل بسبب كل تغيير", en: "A history with the reason for each change" },
    { ar: "بريد للعميل عند عودة المنتج", en: "An email to customers when it's back" },
  ],
  keywords: ["inventory", "stock", "low stock", "restock", "back in stock", "notify me", "stock history", "makhzon"],
  icon: { background: "#E6F4EA", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "inventory",
  surfaces: [],
});
