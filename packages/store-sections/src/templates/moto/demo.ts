/**
 * Moto's demo store and its own content (`moto`, no niche pack: the
 * motorcycle niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v6), with no ratings and no previous
 * prices (a template shows no invented figures and no offers), the armoured
 * gloves now padded gloves (a protection claim no photo shows), and the most
 * ordered product first, so the newest product is also one the home's
 * best-sellers grid shows. The tree's made-up brands with their product
 * counts and its question about helmet certification are gone: a template
 * names no brand a seller does not stock and states no safety fact. `sold90`
 * only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-20):
 * helmets resting on seats, gloves, a leather jacket on a hook, grips and a
 * rear wheel. No riders, no hands and no motorcycle badges. Hero 30817488 (a
 * white helmet on a bike). No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no protection, certification or delivery promises. The theme's name is
 * never in it, not even inside "Motorcycle" (the Liquid checks match it as a
 * plain substring), so the copy says "bike" and «الدراجة النارية».
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  openHelmet: pexels(17533722, 900),
  whiteHelmet: pexels(30817488, 900),
  whiteHelmetWide: pexels(30817488, 1920),
  glovesSeat: pexels(18171625, 900),
  glovesMono: pexels(33582592, 900),
  jacket: pexels(8113002, 900),
  grips: pexels(20522567, 900),
  rearWheel: pexels(32683778, 900),
  twoBikes: pexels(19376383, 900),
  twoBikesWide: pexels(19376383, 1200),
  ventMount: pexels(13536013, 900),
  powerBank: pexels(3921704, 900),
};

/** Moto's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خوذ وقفازات وسترات للركوب", "Helmets, gloves and riding jackets"),
    L("المقاسات في صفحة كل منتج", "Sizes on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("خوذة بيضاء على دراجة نارية في مرآب", "A white helmet on a bike in a garage"),
    eyebrow: L("خوذ وأدوات ركوب", "Helmets and riding gear"),
    title: L("أدوات ركوب الدراجات النارية", "Gear for your bike rides"),
    line: L("خوذ وقفازات وسترات ركوب بمقاسات واضحة.", "Helmets, gloves and riding jackets with clear sizing."),
    cta: L("تسوّق الأدوات", "Shop the gear"),
  },
  categories: { title: L("جهّز نفسك", "Gear up") },
  products: {
    primary: { title: L("اختيارات الراكبين", "Riders’ favourites"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  story: {
    alt: L("دراجتان ناريتان في مرآب", "Two bikes in a garage"),
    eyebrow: L("من نحن", "About us"),
    title: L("نختار خوذًا وأدوات ركوب بمواصفات واضحة، ونكتب مقاس كل قطعة في صفحتها.", "We choose helmets and riding gear with clear specs, and list every piece’s size on its page."),
    text: L("وسترات وقفازات ركوب وقطع للدراجة.", "And riding jackets, gloves and parts for the bike."),
    cta: L("اقرأ حكايتنا", "Read our story"),
  },
  newsletter: {
    title: L("الجديد للراكبين في بريدك", "New for riders, in your inbox"),
    line: L("رسالة عن أحدث الخوذ وأدوات الركوب في المتجر.", "A letter about the newest helmets and riding gear in the shop."),
  },
  footer: { line: L("خوذ وأدوات ركوب للدراجات النارية.", "Helmets and riding gear for bikes.") },
  about: {
    line: L("خوذ وأدوات ركوب للدراجات النارية.", "Helmets and riding gear for bikes."),
    alt: L("دراجتان ناريتان في مرآب", "Two bikes in a garage"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أدوات ركوب مختارة", "Chosen riding gear"),
    text: L(
      "خوذ وقفازات وسترات وقطع للدراجة، بمقاسات ومواصفات واضحة.\nتواصل معنا لأي سؤال عن المقاس أو الموديل.",
      "Helmets, gloves, jackets and bike parts with clear sizes and specs.\nContact us with any question about a size or a model.",
    ),
    more: L("تواصل معنا لأي سؤال عن المقاس أو الموديل.", "Contact us with any question about a size or a model."),
    cta: L("تسوّق الخوذ", "Shop helmets"),
  },
  contact: {
    title: L("اسأل عن مقاس أو موديل", "Ask about a size or a model"),
    line: L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المقاسات والمواصفات والطلبات.", "Sizes, specs and orders."),
    question: L("كيف أعرف مقاس الخوذة؟", "How do I find my helmet size?"),
    answer: L("استخدم شريط قياس وقارن المقاس بجدول المقاسات في صفحة المنتج.", "Measure with a tape and match the size chart on the product page."),
    items: [
      { question: L("كيف أعرف مقاس الخوذة؟", "How do I find my helmet size?"), answer: L("استخدم شريط قياس وقارن المقاس بجدول المقاسات في صفحة المنتج.", "Measure with a tape and match the size chart on the product page.") },
      { question: L("هل يمكنني تعديل طلبي أو إلغاؤه؟", "Can I change or cancel my order?"), answer: L("تواصل معنا في أقرب وقت لنراجع طلبك.", "Contact us as soon as possible so we can review your order.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني استبدال المقاس؟", "Can I swap a size?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.whiteHelmetWide, tall: PHOTOS.whiteHelmetWide },
    story: PHOTOS.twoBikesWide,
  },
};

const catalogue = demoStore({
  name: L("موتو كلوب", "Moto Club"),
  description: L("خوذ وأدوات ركوب للدراجات النارية.", "Helmets and riding gear for bikes."),
  categories: [
    ["helmets", "خوذ", "Helmets", PHOTOS.openHelmet],
    ["gloves-jackets", "قفازات وسترات", "Gloves & jackets", PHOTOS.glovesSeat],
    ["bike", "للدراجة", "For the bike", PHOTOS.grips],
    ["jackets", "سترات", "Jackets", PHOTOS.jacket],
    ["parts", "قطع غيار", "Parts", PHOTOS.rearWheel],
    ["mounts", "حوامل هواتف", "Phone mounts", PHOTOS.ventMount],
    ["power", "بطاريات وشواحن", "Charging", PHOTOS.powerBank],
    ["riding-sets", "أطقم ركوب", "Riding sets", PHOTOS.twoBikes],
  ],
  products: [
    // The most ordered product first: the newest is also a best seller (see the header).
    ["handlebar-phone-mount", "mounts", "حامل هاتف للمقود", "Handlebar Phone Mount", PHOTOS.ventMount, 480, { sold90: 210 }],
    ["retro-open-helmet", "helmets", "خوذة ريترو مفتوحة", "Retro Open-Face Helmet", PHOTOS.openHelmet, 3400, { isFeatured: true, sold90: 120 }],
    ["white-full-face-helmet", "helmets", "خوذة كاملة بيضاء", "White Full-Face Helmet", PHOTOS.whiteHelmet, 4900, { sold90: 88 }],
    ["leather-riding-gloves", "gloves-jackets", "قفازات ركوب جلد", "Leather Riding Gloves", PHOTOS.glovesSeat, 950, { sold90: 170 }],
    ["armoured-gloves", "gloves-jackets", "قفازات ركوب مبطّنة", "Padded Riding Gloves", PHOTOS.glovesMono, 1250, { isFeatured: true, sold90: 104 }],
    ["shearling-riding-jacket", "jackets", "سترة جلد بفرو", "Shearling Riding Jacket", PHOTOS.jacket, 6800, { sold90: 32 }],
    ["comfort-grips", "bike", "مقابض مريحة", "Comfort Grips", PHOTOS.grips, 420, { sold90: 140 }],
    ["brake-disc-set", "parts", "طقم أقراص فرامل", "Brake Disc Set", PHOTOS.rearWheel, 2100, { inStock: false, sold90: 26 }],
    ["ride-power-bank", "power", "بطارية متنقلة للرحلات", "Ride Power Bank", PHOTOS.powerBank, 790, { sold90: 64 }],
    ["new-rider-set", "riding-sets", "طقم الراكب الجديد", "New Rider Set", PHOTOS.whiteHelmetWide, 6200, { sold90: 24 }],
    // Three more for the bike, so its row fills four.
    ["rear-brake-disc", "bike", "قرص فرامل خلفي", "Rear Brake Disc", PHOTOS.rearWheel, 1250, { sold90: 18 }],
    ["quick-release-phone-mount", "bike", "حامل هاتف سريع الفك", "Quick-Release Phone Mount", PHOTOS.ventMount, 560, { sold90: 16 }],
    ["compact-power-bank", "bike", "بطارية متنقلة صغيرة", "Compact Power Bank", PHOTOS.powerBank, 650, { sold90: 14 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
