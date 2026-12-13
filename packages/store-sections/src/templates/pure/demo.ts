/**
 * Pure's demo store and its own content (`pure` with no niche pack): Nabta,
 * a small skincare shop.
 *
 * The catalog is the tree look's (v7), with three changes: no ratings (a
 * template shows no invented figures; `rating: null` as Noura's), the Rosehip
 * Face Oil is gone (its photo, 10819538, shows fingertips), and so is the
 * Eucalyptus Body Lotion with its Body care category (it shared one photo with
 * the Light Day Lotion, two cards side by side). One product is new on an
 * existing photo: the Face Oil Duo on 7796455, the amber bottles the tree look
 * used on its about page. `sold90` only orders the best sellers; it is never
 * shown.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20) and again for
 * this one (2026-12-13): bottles, droppers, jars and tubes on plain surfaces,
 * no people, hands or brand labels. No new photo. Hero 8101534 (the serum
 * bottle), story 4857813 (a dropper bottle beside eucalyptus), the routine's
 * wide photo 6690232 (two cream jars on marble, cropped wide), category tiles
 * from the products. The categories put the serums 4th, the category the
 * home's rail shows (home.ts): the only one with four products.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no services, results or
 * medical claims. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  serum: pexels(8101534, 900),
  serumHero: pexels(8101534, 1400),
  vitaminC: pexels(8054400, 900),
  eucalyptusOil: pexels(4857813, 900),
  eucalyptusStory: pexels(4857813, 1200),
  creamJars: pexels(6690232, 900),
  creamJarsWide: pexels(6690232, 1600),
  lotions: pexels(7691162, 900),
  squeezeTubes: pexels(8049849, 900),
  set: pexels(6167398, 900),
  amberBottles: pexels(7796455, 900),
};

/** Nabta's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("قائمة المكونات كاملة في صفحة كل منتج", "The full ingredient list on every product page")],
  hero: {
    alt: L("زجاجة سيرم بقطّارة على علبة خشبية", "A serum bottle with a dropper on a wooden lid"),
    title: L("عناية بالبشرة بمكونات بسيطة", "Skincare with simple ingredients"),
    line: L("مكونات قليلة وواضحة، مناسبة للاستخدام اليومي.", "Short, clear ingredient lists for everyday use."),
    // The button goes to the newest products (home.ts).
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: {
      title: L("الأكثر مبيعًا", "Best sellers"),
      line: L("أكثر أربعة منتجات طلبًا في المتجر.", "The four most ordered products in the shop."),
    },
  },
  story: {
    alt: L("زجاجة بقطّارة بجانب فرع أوكالبتوس على رخام", "A dropper bottle beside a eucalyptus branch on marble"),
    eyebrow: L("في كل عبوة", "In every bottle"),
    title: L("مكونات أقل، لكل منها سبب", "Fewer ingredients, each for a reason"),
    text: L(
      "نختار منتجات بقائمة مكونات قصيرة، ونذكر المكونات كاملة وطريقة الاستخدام في صفحة كل منتج.",
      "We choose products with short ingredient lists, and every product page shows the full list and how to use it.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("صور ومواصفات لكل منتج", "Photos and details for every product") },
    { title: L("روتين من مكان واحد", "One routine, one shop"), line: L("غسول وسيرم ومرطبات", "Cleansers, serums and moisturisers") },
    { title: L("المكونات كاملة", "Full ingredients"), line: L("مكتوبة في صفحة كل منتج", "Listed on every product page") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  // The routine's wide photo (the kit's banner photo and its alt).
  banner: { alt: L("علبتا كريم مفتوحتان على رخام أبيض بين أوراق خضراء", "Two open cream jars on white marble among green leaves") },
  // The routine (the kit's `features`): a title, then four steps of one word and one short line each.
  features: {
    title: L("من أين تبدأ؟", "Where to start?"),
    items: [
      { title: L("التنظيف", "Cleanse"), line: L("غسول صباحًا ومساءً.", "Cleanser morning and night.") },
      { title: L("السيرم", "Serum"), line: L("سيرم واحد حسب احتياجك.", "One serum for your needs.") },
      { title: L("الترطيب", "Moisturise"), line: L("كريم ليلًا ولوشن نهارًا.", "Cream at night, lotion by day.") },
      { title: L("الحماية", "Protect"), line: L("واقي شمس كل صباح.", "Sunscreen every morning.") },
    ],
  },
  newsletter: {
    title: L("جديد المتجر في بريدك", "What is new, in your inbox"),
    line: L("رسالة شهرية عن المنتجات الجديدة.", "A monthly letter about new products."),
  },
  footer: { line: L("منتجات عناية بالبشرة بمكونات قليلة وواضحة.", "Skincare with short, clear ingredient lists.") },
  about: {
    line: L("متجر لمنتجات العناية بالبشرة بمكونات واضحة.", "A skincare shop with clear ingredient lists."),
    alt: L("زجاجة بقطّارة بجانب فرع أوكالبتوس على رخام", "A dropper bottle beside a eucalyptus branch on marble"),
    title: L("عناية بسيطة لكل يوم", "Simple care for every day"),
    text: L(
      "نختار منتجات العناية بالبشرة بمكونات قليلة وواضحة.\nونعرض قائمة المكونات كاملة وطريقة الاستخدام في صفحة كل منتج.",
      "We choose skincare with short, clear ingredient lists.\nEvery product page shows the full list and how to use it.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو طريقة استخدامه.", "Ask us about any product or how to use it."),
  },
  faq: {
    line: L("المكونات والروتين والطلبات.", "Ingredients, routine and orders."),
    items: [
      { question: L("أين أجد مكونات المنتج؟", "Where do I find a product's ingredients?"), answer: L("قائمة المكونات كاملة في صفحة كل منتج.", "The full ingredient list is on every product page.") },
      {
        question: L("بأي ترتيب أستخدم المنتجات؟", "In what order do I use the products?"),
        answer: L("الغسول أولًا، ثم السيرم، ثم المرطب، ثم واقي الشمس صباحًا.", "Cleanser first, then serum, then moisturiser, then sunscreen in the morning."),
      },
      {
        question: L("لست متأكدًا مما يناسبني، ماذا أفعل؟", "I am not sure what suits me. What should I do?"),
        answer: L("تواصل معنا وسنساعدك في الاختيار.", "Contact us and we will help you choose."),
      },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.serumHero, tall: PHOTOS.serumHero }, story: PHOTOS.eucalyptusStory, banner: PHOTOS.creamJarsWide },
};

const catalogue = demoStore({
  name: L("نبتة", "Nabta"),
  description: L("منتجات عناية بالبشرة بمكونات قليلة وواضحة.", "Skincare with short, clear ingredient lists."),
  categories: [
    ["cleansers", "غسول", "Cleansers", PHOTOS.squeezeTubes],
    ["moisturisers", "مرطبات", "Moisturisers", PHOTOS.creamJars],
    ["sets", "مجموعات", "Sets", PHOTOS.set],
    ["serums", "سيرم وزيوت", "Serums & oils", PHOTOS.serum],
  ],
  // Newest first. Best sellers (`sold90`): the serum, the night cream, the cleanser and vitamin C; the library grid shows the next four.
  products: [
    ["hyaluronic-water-serum", "serums", "سيرم الهيالورونيك", "Hyaluronic Water Serum", PHOTOS.serum, 690, { isFeatured: true, sold90: 348 }],
    ["oat-milk-cleanser", "cleansers", "غسول حليب الشوفان", "Oat Milk Cleanser", PHOTOS.squeezeTubes, 450, { sold90: 212 }],
    ["vitamin-c-serum", "serums", "سيرم فيتامين سي", "Vitamin C Serum", PHOTOS.vitaminC, 780, { compareAtPrice: 920, sold90: 190 }],
    ["face-oil-duo", "serums", "مجموعة زيوت الوجه", "Face Oil Duo", PHOTOS.amberBottles, 980, { sold90: 52 }],
    ["eucalyptus-night-oil", "serums", "زيت ليلي بالأوكالبتوس", "Eucalyptus Night Oil", PHOTOS.eucalyptusOil, 690, { sold90: 40 }],
    ["night-cream", "moisturisers", "كريم ليلي", "Night Cream", PHOTOS.creamJars, 720, { sold90: 265 }],
    ["light-day-lotion", "moisturisers", "لوشن نهاري خفيف", "Light Day Lotion", PHOTOS.lotions, 590, { sold90: 74 }],
    ["morning-set", "sets", "مجموعة الصباح", "The Morning Set", PHOTOS.set, 1650, { compareAtPrice: 1890, sold90: 58 }],
  ],
});

/** No ratings: a template shows no invented figures (as Noura's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
