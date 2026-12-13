import { defineApp } from "../manifest";

/** Store design › Domain, listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "custom_domain",
  slug: "custom-domain",
  kind: "app",
  category: "storefront",
  mechanism: "server",
  name: { ar: "نطاقك الخاص", en: "Custom domain" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "افتح متجرك على نطاق تملكه، مثل yourstore.com.", en: "Open your store on a domain you own, like yourstore.com." },
  description: { ar: "اربط متجرك بنطاق اشتريته من أي شركة، وأضف السجلات التي نعرضها لك. شهادة الأمان تُضاف تلقائيًا، ورابط طلبي القديم يحوّل الزوار إلى نطاقك. ويمكنك أيضًا تغيير رابط متجرك على طلبي.", en: "Connect your store to a domain you bought from any company, and add the records we show you. The security certificate is added by itself, and your old Tallaby link sends visitors to your domain. You can also change your store's Tallaby link." },
  highlights: [
    { ar: "شهادة أمان تلقائية", en: "An automatic security certificate" },
    { ar: "خطوات لكل شركة نطاقات", en: "Steps for each domain company" },
    { ar: "على الخطتين", en: "On both plans" },
  ],
  keywords: ["domain", "custom domain", "dns", "ssl", "own domain", "website address", "dot com"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "custom_domain",
  surfaces: [],
});
