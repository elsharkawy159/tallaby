/**
 * Barber's demo store and its own content (`barber` with no niche pack):
 * Maktab Barber, shaving and grooming tools for men.
 *
 * The catalog is the tree look's (v6) with no ratings (a template shows no
 * invented figures). The tree look's chair price menu and its WhatsApp-style
 * buyer messages are gone: a template promises no services and invents no
 * quotes. `sold90` is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree look (2026-10-21): empty
 * barbershop interiors, amber beard oil bottles, a balm jar, razors, brushes
 * and combs on plain surfaces. No people, no hands and no brand labels. No new
 * photo. Hero 20785318 (leather chairs), about 1895701 (a chair by a brick
 * wall), the wide banner 36305681 (the barber kit, cropped wide).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does (the
 * `mens-grooming` pack fills the same slots). Copy follows the
 * template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  shopHero: pexels(20785318),
  shopAbout: pexels(1895701),
  kitBanner: pexels(36305681, 2000),
  cedarOil: pexels(6694147, 900),
  sandalOil: pexels(8709583, 900),
  beardBalm: pexels(27544670, 900),
  shavingSoap: pexels(995300, 900),
  safetyRazor: pexels(15088735, 900),
  brushStand: pexels(9201296, 900),
  aftershave: pexels(8789597, 900),
  beardComb: pexels(15694772, 900),
  razorComb: pexels(9456811, 900),
  barberKit: pexels(36305681, 900),
};

/** Maktab Barber's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أدوات حلاقة ولحية وعناية بالشعر", "Shaving, beard and hair care tools"),
    L("صور ومواصفات لكل منتج", "Photos and specs for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("كراسي حلاقة جلدية في صالون", "Leather barber chairs in a barbershop"),
    eyebrow: L("أدوات الحلاقة", "Shaving tools"),
    title: L("أدوات الحلاقة والعناية للرجال", "Shaving and grooming tools for men"),
    line: L("زيوت لحية وأمواس وفرش وأطقم حلاقة.", "Beard oils, razors, brushes and shaving kits."),
    cta: L("تسوّق العناية", "Shop grooming"),
    cta2: L("تواصل معنا", "Contact us"),
  },
  categories: { title: L("اللحية أم الحلاقة؟", "Beard or shave?") },
  products: {
    primary: { title: L("وصل حديثًا", "Just in"), line: L("أحدث المنتجات في المتجر.", "The newest products in the store.") },
  },
  banner: {
    alt: L("طقم حلاقة كامل على سطح داكن", "A full shaving kit on a dark surface"),
    eyebrow: L("أطقم الحلاقة", "Shaving kits"),
    title: L("كل أدوات الحلاقة في طقم واحد", "Every shaving tool in one kit"),
    line: L("موس وفرشاة وصابون ومشط، مرتبة في علبة واحدة.", "A razor, a brush, soap and a comb, neatly boxed."),
    cta: L("تسوّق الأطقم", "Shop kits"),
  },
  features: {
    eyebrow: L("ما نقدّمه", "What we carry"),
    title: L("كل أقسام العناية", "Every part of grooming"),
    items: [
      { title: L("الحلاقة", "Shaving"), line: L("أمواس وفرش وصابون حلاقة.", "Razors, brushes and shaving soap.") },
      { title: L("اللحية", "Beard care"), line: L("زيوت وبلسم وأمشاط.", "Oils, balms and combs.") },
      { title: L("بعد الحلاقة", "Aftershave"), line: L("كولونيا منعشة بعد الحلاقة.", "Cooling aftershave.") },
      { title: L("الأطقم", "Kits"), line: L("أطقم حلاقة كاملة في علبة.", "Complete shaving kits in a box.") },
    ],
  },
  newsletter: {
    title: L("نصائح العناية", "Grooming tips"),
    line: L("رسالة شهرية عن العناية باللحية وأحدث المنتجات.", "A monthly letter on beard care and our newest products."),
  },
  footer: { line: L("أدوات حلاقة وعناية للرجال.", "Shaving and grooming for men.") },
  about: {
    line: L("منتجات الحلاقة والعناية باللحية والشعر.", "Shaving, beard and hair care products."),
    alt: L("كرسي حلاقة بجانب جدار من الطوب ونباتات", "A barber chair beside a brick wall and plants"),
    eyebrow: L("من نحن", "About us"),
    title: L("أدوات حلاقة مختارة بعناية", "Shaving tools chosen with care"),
    text: L(
      "نقدّم زيوت اللحية وصابون الحلاقة والأمواس والفرش، ونختار كل منتج بعناية.\nوفي كل صفحة منتج المكونات وطريقة الاستخدام.",
      "We offer beard oils, shaving soap, razors and brushes, each chosen with care.\nEvery product page lists the ingredients and how to use it.",
    ),
    more: L("وفي كل صفحة منتج المكونات وطريقة الاستخدام.", "Every product page lists the ingredients and how to use it."),
    cta: L("تسوّق العناية", "Shop grooming"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن أي منتج أو طريقة استخدامه.", "Ask about any product or how to use it."),
    heading: L("لأي سؤال، تواصل معنا", "Questions? Contact us"),
  },
  faq: {
    line: L("المنتجات والاستخدام والطلبات.", "Products, use and orders."),
    question: L("كيف أختار زيت اللحية المناسب؟", "How do I choose a beard oil?"),
    answer: L("اقرأ وصف كل زيت ورائحته في صفحة المنتج، وتواصل معنا لأي سؤال.", "Read each oil's description and scent on its product page, and contact us with any question."),
    items: [
      { question: L("كيف أختار زيت اللحية المناسب؟", "How do I choose a beard oil?"), answer: L("اقرأ وصف كل زيت ورائحته في صفحة المنتج، وتواصل معنا لأي سؤال.", "Read each oil's description and scent on its product page, and contact us with any question.") },
      { question: L("كيف أستخدم زيت اللحية؟", "How do I use beard oil?"), answer: L("ضع بضع قطرات على اللحية ثم وزّعها بالمشط.", "Put a few drops on your beard, then spread it with a comb.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.shopHero, tall: PHOTOS.shopHero }, story: PHOTOS.shopAbout, banner: PHOTOS.kitBanner },
};

const catalogue = demoStore({
  name: L("مكتب الحلّاق", "Maktab Barber"),
  description: L("زيوت لحية وأطقم وأدوات حلاقة للرجال.", "Beard oils, kits and shaving tools for men."),
  categories: [
    ["beard", "اللحية", "Beard", PHOTOS.cedarOil],
    ["shave", "الحلاقة", "Shave", PHOTOS.safetyRazor],
    ["kits", "أطقم", "Kits", PHOTOS.barberKit],
    ["balms", "بلسم وشمع للشعر", "Balms & wax", PHOTOS.beardBalm],
    ["razors", "أمواس", "Razors", PHOTOS.razorComb],
    ["brushes", "فرش حلاقة", "Brushes", PHOTOS.brushStand],
    ["aftershave", "كولونيا بعد الحلاقة", "Aftershave", PHOTOS.aftershave],
    ["combs", "أمشاط", "Combs", PHOTOS.beardComb],
  ],
  // Newest first: the main grid shows the newest four, the library grid the next four.
  products: [
    ["cedar-beard-oil", "beard", "زيت لحية بالسيدار", "Cedar Beard Oil", PHOTOS.cedarOil, 320, { isFeatured: true, sold90: 240 }],
    ["beard-balm", "balms", "بلسم لحية", "Beard Balm", PHOTOS.beardBalm, 260, { compareAtPrice: 310, sold90: 88 }],
    ["shaving-soap", "shave", "صابون حلاقة", "Shaving Soap", PHOTOS.shavingSoap, 190, { sold90: 130 }],
    ["barber-kit", "kits", "طقم الحلاقة", "Barber Kit", PHOTOS.barberKit, 1150, { isFeatured: true, sold90: 60 }],
    ["sandalwood-beard-oil", "beard", "زيت لحية بالصندل", "Sandalwood Beard Oil", PHOTOS.sandalOil, 340, { sold90: 72 }],
    ["cedar-beard-balm", "beard", "بلسم لحية بالسيدار", "Cedar Beard Balm", PHOTOS.beardBalm, 280, { sold90: 48 }],
    ["safety-razor", "razors", "موس أمان", "Safety Razor", PHOTOS.safetyRazor, 450, { sold90: 54 }],
    ["shaving-brush-stand", "brushes", "فرشاة حلاقة مع حامل", "Shaving Brush & Stand", PHOTOS.brushStand, 690, { compareAtPrice: 820, sold90: 30 }],
    ["cooling-aftershave", "aftershave", "كولونيا منعشة بعد الحلاقة", "Cooling Aftershave", PHOTOS.aftershave, 280, { sold90: 66 }],
    ["wooden-beard-comb", "combs", "مشط لحية خشبي", "Wooden Beard Comb", PHOTOS.beardComb, 120, { sold90: 110 }],
    ["straight-razor-comb", "razors", "موس حلاقة ومشط", "Straight Razor & Comb", PHOTOS.razorComb, 520, { sold90: 22 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
