import { defineApp } from "../manifest";

/** Online store › Blog, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "blog",
  slug: "blog",
  kind: "app",
  category: "storefront",
  mechanism: "server",
  name: { ar: "المدونة", en: "Blog" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "اكتب مقالات تجيب عن أسئلة عملائك وتظهر في جوجل.", en: "Write posts that answer customers' questions and can show on Google." },
  description: { ar: "لكل متجر مدونة. اكتب المقال وأضف صورة غلاف وقسمًا، وانشره الآن أو حدّد موعد نشره. تكتب عنوانه ووصفه في نتائج البحث، وترجع إلى نسخة سابقة إذا احتجت.", en: "Every store has a blog. Write a post, add a cover image and a category, and publish it now or set a time. You write how it shows in search results, and can go back to an earlier version." },
  highlights: [
    { ar: "نشر الآن أو في موعد تحدده", en: "Publish now or at a set time" },
    { ar: "أقسام ووسوم", en: "Categories and tags" },
    { ar: "عنوان ووصف لنتائج البحث", en: "A title and description for search results" },
  ],
  keywords: ["blog", "posts", "articles", "content", "seo", "modawana"],
  icon: { background: "#FDEDE8", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "blog",
  surfaces: [],
});
