import { defineApp } from "../manifest";

/** Marketing tools › Newsletter subscribers (F-16d), listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "newsletter_subscribers",
  slug: "newsletter-subscribers",
  kind: "app",
  category: "marketing",
  mechanism: "server",
  name: { ar: "المشتركين في النشرة", en: "Newsletter subscribers" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اجمع بريد زوار متجرك لتراسلهم بالجديد.", en: "Collect your visitors' emails to tell them what's new." },
  description: { ar: "أضف قسم النشرة أو نافذة منبثقة إلى موقعك، ليترك الزوار بريدهم. ترى من اشترك، وتبحث في القائمة، وتنزّلها ملفًا، وتلغي اشتراك من يطلب ذلك. ثم راسلهم من حملات البريد الإلكتروني.", en: "Add a newsletter section or a pop-up to your website so visitors leave their email. See who signed up, search the list, download it as a file, and unsubscribe anyone who asks. Then email them from Email campaigns." },
  highlights: [
    { ar: "قسم نشرة أو نافذة منبثقة", en: "A newsletter section or a pop-up" },
    { ar: "تنزيل القائمة ملفًا", en: "Download the list as a file" },
    { ar: "إلغاء الاشتراك بضغطة", en: "Unsubscribe in one click" },
  ],
  keywords: ["newsletter", "subscribers", "email list", "signup form", "mailing list", "popup"],
  icon: { background: "#E8EEFC", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "newsletter_subscribers",
  surfaces: [],
});
