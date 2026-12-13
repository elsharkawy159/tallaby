import { defineApp } from "../manifest";

/** Orders › Customers (F-01), listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "customers",
  slug: "customers",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "العملاء", en: "Customers" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اعرف من يطلب منك كثيرًا ومن يرفض الاستلام.", en: "See who orders from you often and who refuses deliveries." },
  description: { ar: "كل من طلب من متجرك في قائمة واحدة، مجمّعين برقم الهاتف. ترى طلبات كل عميل وما أنفقه، وتضيف ملاحظة أو وسمًا لا يراه غيرك، وتحظر رقمًا، وتنزّل القائمة ملف Excel أو ملفًا جاهزًا لإعلانات Meta وTikTok.", en: "Everyone who ordered from your store in one list, grouped by phone number. See each customer's orders and spending, add a note or tag only you see, block a number, and download the list as an Excel file or a file ready for Meta and TikTok ads." },
  highlights: [
    { ar: "الطلبات والإنفاق لكل عميل", en: "Orders and spending for each customer" },
    { ar: "ملاحظات ووسوم خاصة بك", en: "Your own notes and tags" },
    { ar: "تنزيل القائمة للإعلانات", en: "Download the list for ads" },
  ],
  keywords: ["customers", "crm", "customer list", "tags", "notes", "export customers", "audience", "omala"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "customers",
  surfaces: [],
});
