import { defineApp } from "../manifest";

/** Products › Reviews & Q&A, listed in the App Center too (owner, 2026-12-13). */
export default defineApp({
  id: "reviews",
  slug: "reviews",
  kind: "app",
  category: "marketing",
  mechanism: "server",
  name: { ar: "التقييمات والأسئلة", en: "Reviews and questions" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "تابع تقييمات عملائك وأجب عن أسئلتهم.", en: "Follow your customers' reviews and answer their questions." },
  description: { ar: "تقييمات المنتجات والمتجر وأسئلة العملاء في مكان واحد. أجب عن الأسئلة، ورتّب التقييمات لترى الأقل أولًا، وأضف إلى المنتج تقييمات حقيقية وصلتك على واتساب أو Instagram.", en: "Product reviews, store reviews and customer questions in one place. Answer questions, sort reviews to see the lowest first, and add real reviews you got on WhatsApp or Instagram to a product." },
  highlights: [
    { ar: "أجب عن أسئلة العملاء", en: "Answer customer questions" },
    { ar: "تقييمات المنتجات والمتجر", en: "Product and store reviews" },
    { ar: "أضف تقييمات وصلتك في مكان آخر", en: "Add reviews you got elsewhere" },
  ],
  keywords: ["reviews", "ratings", "questions", "q&a", "social proof", "testimonials", "taqyeem"],
  icon: { background: "#FFF4DE", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "reviews",
  surfaces: [],
});
