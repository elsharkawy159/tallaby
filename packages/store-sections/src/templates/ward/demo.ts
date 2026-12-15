/**
 * Ward's demo store and its own content (`ward` with no niche pack): skin,
 * body and hair care products.
 *
 * The catalog is the tree look's (v5) with no ratings (a template shows no
 * invented figures). `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree look (2026-10-23): dropper
 * bottles, a serum and gua sha set, amber oil and pump bottles, cream jars,
 * olive soap bars. No people, no hands and no brand labels. No new photo. The
 * bento: face care 8102128 (large), body care 7796159 and hair care 7795790
 * (the tree look's three carousel slides); about 8709569.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no health, result or
 * medical claims. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  faceBanner: pexels(8102128, 1600),
  bodyBanner: pexels(7796159, 1200),
  hairBanner: pexels(7795790, 1200),
  faceOil: pexels(12146904, 900),
  toner: pexels(4735943, 900),
  faceWash: pexels(6811698, 900),
  oliveSoap: pexels(6690863, 900),
  bodyOil: pexels(7795790, 900),
  hairOil: pexels(7796159, 900),
  ritualSet: pexels(8102128, 900),
  sheaButter: pexels(6690234, 900),
  pumpTrio: pexels(8709569, 900),
  aboutPump: pexels(8709569, 1200),
};

/** Ward's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("منتجات العناية بالبشرة والجسم والشعر", "Skin, body and hair care products"),
    L("المكونات مكتوبة في صفحة كل منتج", "Ingredients on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("سيروم وأداة جوا شا وصابونة على قماش أسود", "A serum, a gua sha and a soap bar on black cloth"),
    eyebrow: L("العناية بالبشرة", "Skincare"),
    title: L("غسول وسيروم وكريم", "Cleanser, serum and cream"),
    line: L("منتجات العناية بالبشرة والجسم والشعر لكل يوم.", "Skin, body and hair care products for every day."),
    cta: L("تسوّق كل المنتجات", "Shop all"),
  },
  // The bento's two other photos: body care, then hair care.
  slides: [
    { alt: L("فرشاة جسم وزيت عسلي اللون على صينية خشبية", "A body brush and amber oil on a wooden tray"), title: L("العناية بالجسم", "Body care") },
    { alt: L("زجاجات زيت عسلية اللون بمضخة وقطّارة", "Amber pump and dropper bottles of oil"), title: L("العناية بالشعر", "Hair care") },
  ],
  categories: { title: L("ما الذي تبحث عنه؟", "What are you looking for?") },
  products: {
    primary: { title: L("منتجات أساسية", "Essentials"), line: L("المنتجات الأكثر طلبًا في المتجر.", "The most ordered products in the store.") },
  },
  trust: [
    { title: L("مكونات واضحة", "Clear ingredients"), line: L("المكونات مكتوبة في صفحة كل منتج.", "Ingredients listed on every product page.") },
    { title: L("للبشرة والجسم والشعر", "Skin, body and hair care"), line: L("تشكيلة لكل خطوة في روتين العناية.", "A range for every step of a care routine.") },
    { title: L("صور ومواصفات", "Photos and specs"), line: L("صور ومواصفات لكل منتج.", "Photos and specs for every product.") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن منتج.", "With any question about a product.") },
  ],
  newsletter: {
    title: L("جديد المتجر في بريدك", "What is new, in your inbox"),
    line: L("رسالة شهرية عن المنتجات الجديدة.", "A monthly letter about new products."),
  },
  footer: { line: L("منتجات العناية بالبشرة والجسم والشعر.", "Skin, body and hair care products.") },
  about: {
    line: L("منتجات العناية بالبشرة والجسم والشعر.", "Skin, body and hair care products."),
    alt: L("زجاجات عسلية اللون بمضخة بجانب مروحة ورقية", "Amber pump bottles beside a paper fan"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("منتجات قليلة مختارة بعناية", "A few carefully chosen products"),
    text: L(
      "زيوت وصابون وتونر وكريمات للعناية اليومية، مع المكونات في صفحة كل منتج.\nتواصل معنا لأي سؤال عن منتج.",
      "Oils, soaps, toners and creams for daily care, with ingredients on every product page.\nContact us with any question about a product.",
    ),
    more: L("تواصل معنا لأي سؤال عن منتج.", "Contact us with any question about a product."),
    cta: L("تسوّق الأكثر مبيعًا", "Shop best sellers"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن أي منتج أو طريقة استخدامه.", "Ask about any product or how to use it."),
    heading: L("اسأل عن منتج", "Ask about a product"),
  },
  faq: {
    line: L("المنتجات والمكونات والطلبات.", "Products, ingredients and orders."),
    question: L("أين أجد طريقة الاستخدام؟", "Where do I find how to use a product?"),
    answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it."),
    items: [
      { question: L("أين أجد طريقة الاستخدام؟", "Where do I find how to use a product?"), answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it.") },
      { question: L("أين أجد مكونات المنتج؟", "Where do I find a product's ingredients?"), answer: L("المكونات مكتوبة في صفحة كل منتج.", "Every product page lists its ingredients.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.faceBanner, tall: PHOTOS.faceBanner },
    slides: [PHOTOS.bodyBanner, PHOTOS.hairBanner],
    story: PHOTOS.aboutPump,
  },
};

const catalogue = demoStore({
  name: L("ورد", "Ward"),
  description: L("منتجات العناية بالبشرة والجسم والشعر.", "Skin, body and hair care products."),
  categories: [
    ["face", "الوجه", "Face", PHOTOS.faceOil],
    ["body", "الجسم", "Body", PHOTOS.oliveSoap],
    ["hair", "الشعر", "Hair", PHOTOS.hairOil],
    ["sets", "أطقم", "Sets", PHOTOS.ritualSet],
    ["cleansers", "غسول", "Cleansers", PHOTOS.faceWash],
    ["shower", "الاستحمام", "Shower", PHOTOS.pumpTrio],
  ],
  products: [
    ["prickly-pear-face-oil", "face", "زيت التين الشوكي", "Prickly Pear Face Oil", PHOTOS.faceOil, 690, { isFeatured: true, sold90: 164 }],
    ["rose-water-toner", "face", "تونر ماء الورد", "Rose Water Toner", PHOTOS.toner, 320, { sold90: 120 }],
    ["olive-oil-soap-trio", "body", "٣ قطع صابون زيت الزيتون", "Olive Oil Soap Trio", PHOTOS.oliveSoap, 240, { sold90: 210 }],
    ["sesame-body-oil", "body", "زيت سمسم للجسم", "Sesame Body Oil", PHOTOS.bodyOil, 380, { sold90: 48 }],
    ["rosemary-hair-oil", "hair", "زيت إكليل الجبل للشعر", "Rosemary Hair Oil", PHOTOS.hairOil, 290, { compareAtPrice: 340, sold90: 188 }],
    ["full-ritual-set", "sets", "طقم الروتين الكامل", "Full Ritual Set", PHOTOS.ritualSet, 1290, { compareAtPrice: 1520, sold90: 62 }],
    ["gentle-face-wash", "cleansers", "غسول وجه لطيف", "Gentle Face Wash", PHOTOS.faceWash, 280, { sold90: 90 }],
    ["shea-body-butter", "body", "زبدة شيا للجسم", "Shea Body Butter", PHOTOS.sheaButter, 420, { inStock: false, sold90: 74 }],
    ["shower-pump-trio", "shower", "طقم جل استحمام وشامبو وبلسم", "Shower Gel, Shampoo & Conditioner Trio", PHOTOS.pumpTrio, 560, { sold90: 58 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
