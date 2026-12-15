/**
 * The words (Arabic, Egyptian everyday words and English) a seller or the AI
 * uses for each kit section, keyed by the kit catalog's ids
 * (`agent/kit-catalog.ts`). The library entries and the editor agent's kit
 * picks read the same lists, so the Add panel and the AI search alike. Pure
 * data: no imports, so the library and the agent never import each other in a
 * cycle.
 */

const HERO = ["hero", "banner", "cover", "main photo", "بانر", "بنر", "واجهة", "هيرو", "غلاف", "الصورة الرئيسية"];
const CATEGORIES = ["categories", "category", "collections", "collection", "تصنيفات", "فئات", "أقسام المنتجات", "أقسام المتجر", "كاتيجوري"];
const PRODUCTS = ["products", "product list", "product grid", "product slider", "product carousel", "product rail", "best sellers", "bestsellers", "new arrivals", "منتجات", "الأكثر مبيعا", "وصل حديثا", "جديدنا"];
const GRID = ["grid", "tiles", "شبكة", "مربعات"];
const RAIL = ["rail", "slider", "carousel", "scroll", "سلايدر", "سلايد", "متحرك"];

export const KIT_KEYWORDS = Object.freeze({
  "hero-split": [...HERO, "split", "side by side", "جنب بعض", "نص ونص"],
  "hero-full": [...HERO, "full width", "full screen", "fullscreen", "background photo", "background image", "بعرض الشاشة", "عرض كامل", "شاشة كاملة", "صورة خلفية"],
  "hero-editorial": [...HERO, "editorial", "magazine", "big heading", "big title", "large type", "مجلة", "عنوان كبير", "عنوان ضخم", "خط كبير"],
  "collection-grid": [...CATEGORIES, ...GRID],
  "collection-rail": [...CATEGORIES, ...RAIL, "round", "circles", "دوائر", "دائري", "مدور"],
  "products-grid": [...PRODUCTS, ...GRID],
  "products-rail": [...PRODUCTS, ...RAIL],
  story: ["story", "our story", "brand story", "image with text", "photo with text", "text and photo", "قصتنا", "قصة", "حكايتنا", "حكاية", "صورة وكلام", "صورة ونص", "صورة مع نص"],
  promises: [
    "promises", "features", "benefits", "why us", "why choose", "trust", "delivery", "shipping", "returns", "cash on delivery", "support",
    "مميزات", "مزايا", "ليه تختارنا", "لماذا نحن", "ليه احنا", "ثقة", "ضمان", "توصيل", "شحن", "استرجاع", "استبدال", "الدفع عند الاستلام",
  ],
  steps: ["steps", "how it works", "how to order", "process", "routine", "خطوات", "ازاي تطلب", "إزاي تطلب", "كيف تطلب", "طريقة الطلب", "مراحل", "روتين"],
  newsletter: ["newsletter", "subscribe", "subscription", "sign up", "signup", "mailing list", "email list", "نشرة", "النشرة البريدية", "اشتراك", "اشترك", "القائمة البريدية", "ايميلات"],
  faq: ["faq", "faqs", "questions", "q&a", "أسئلة", "الأسئلة الشائعة", "أسئلة شائعة", "سؤال", "استفسارات"],
  about: ["about us", "about page", "who we are", "our values", "من نحن", "مين احنا", "مين إحنا", "عن المتجر", "قيمنا"],
  contact: ["contact", "contact us", "get in touch", "reach us", "call us", "تواصل", "تواصل معنا", "اتصل", "اتصال", "كلمنا", "راسلنا", "بيانات التواصل"],
} satisfies Record<string, readonly string[]>);

export type KitKeywordsId = keyof typeof KIT_KEYWORDS;
