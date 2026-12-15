/**
 * Safar's demo store and its own content (`safar` with no niche pack):
 * Rahhal, a shop of camping and trip gear: tents, packs, lanterns, camp
 * stoves and cookware, sleeping gear, chairs and cooler bags.
 *
 * The catalogue is the tree look's (v4) with these changes: no ratings (a
 * template shows no invented figures), and the shop is renamed (the tree's
 * "Safar Gear" carried the template's own name, which a store's site must
 * not show). The tree's delivery days ("24 hours", "Siwa and Sinai") and its
 * customer messages are gone: a template promises no delivery time and
 * invents no reviews. `sold90` only orders the best sellers; it is never
 * shown.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-21): tents by a
 * lake and in a forest, a trekking pack, gas and LED lanterns, camp stoves
 * with a kettle and a coffee pot, a cook set, an air pillow, a folding chair
 * and beach bags. No people, no hands and no gear brands. No new photo. Hero
 * 6271632 (the tent by the lake), story 6271630 (the lake from the tent's
 * door), the three trip columns the gas lantern, the cook set and the chair
 * (each also a product's, as in the tree look).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the gear, no delivery, no services, no
 * figures. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  lakeTentWide: pexels(6271632, 1800),
  lakeTentTall: pexels(6271632, 1000),
  forestTent: pexels(30563253, 900),
  tentView: pexels(6271630, 1200),
  pack: pexels(12220945, 900),
  gasLantern: pexels(6271463, 900),
  ledLantern: pexels(20413588, 900),
  kettleStove: pexels(8911191, 900),
  coffeeStove: pexels(9143864, 900),
  cookSet: pexels(31442974, 900),
  airPillow: pexels(31443014, 900),
  chair: pexels(29458688, 900),
  beachBags: pexels(27528410, 900),
};

/** Rahhal's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("مواصفات كل منتج مذكورة في صفحته", "Every product's specs are on its page")],
  hero: {
    alt: L("خيمة حمراء وبيضاء على شاطئ بحيرة", "A red and white tent on a lake shore"),
    eyebrow: L("معدات الرحلات", "Trip gear"),
    title: L("معدات التخييم والرحلات", "Camping and trip gear"),
    line: L("خيام وحقائب ظهر وكشافات وأدوات طهي للرحلات.", "Tents, backpacks, lanterns and cookware for your trips."),
    cta: L("تسوّق المعدات", "Shop the gear"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث المعدات في المتجر.", "The newest gear in the shop."),
    },
  },
  story: {
    alt: L("منظر بحيرة من باب خيمة", "A lake seen from a tent door"),
    eyebrow: L("في كل منتج", "On every product"),
    title: L("مواصفات واضحة لكل قطعة", "Clear specs for every piece"),
    text: L(
      "نذكر في صفحة كل منتج مقاسه ووزنه وخامته، لتختار ما يناسب رحلتك.",
      "Each product's page lists its size, weight and material, so you can pick what suits your trip.",
    ),
    cta: L("من نحن", "About us"),
  },
  features: {
    title: L("لكل رحلة ما يناسبها", "Gear for each part of the trip"),
    items: [
      { title: L("الإضاءة", "Light"), line: L("كشافات غاز وكشافات LED قابلة للشحن.", "Gas lanterns and rechargeable LED lanterns."), alt: L("كشاف غاز للتخييم", "A gas camp lantern") },
      { title: L("الطهي", "Cooking"), line: L("مواقد وأطقم أوانٍ وأدوات قهوة للرحلات.", "Stoves, cook sets and coffee gear for trips."), alt: L("طقم أواني طهي للتخييم", "A camp cook set") },
      { title: L("الراحة", "Rest"), line: L("كراسي قابلة للطي ولوازم نوم.", "Folding chairs and sleeping gear."), alt: L("كرسي رحلات قابل للطي", "A folding camp chair") },
    ],
  },
  promises: { title: L("قبل الطلب", "Before you order") },
  trust: [
    { title: L("مواصفات واضحة", "Clear specs"), line: L("المقاس والوزن والخامة لكل منتج", "Size, weight and material for every product") },
    { title: L("تشكيلة لكل رحلة", "A range for every trip"), line: L("خيام وإضاءة وطهي ولوازم نوم", "Tents, light, cooking and sleeping gear") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("جديد معدات الرحلات", "New trip gear"),
    line: L("رسالة عند وصول معدات جديدة.", "A letter when new gear arrives."),
  },
  footer: { line: L("خيام وحقائب وإضاءة وأدوات طهي للرحلات.", "Tents, packs, lights and cookware for trips.") },
  about: {
    line: L("معدات تخييم ورحلات.", "Camping and trip gear."),
    alt: L("منظر بحيرة من باب خيمة", "A lake seen from a tent door"),
    title: L("معدات لكل رحلة", "Gear for every trip"),
    text: L(
      "رحّال متجر لمعدات التخييم والرحلات: خيام وحقائب ظهر وكشافات وأدوات طهي ولوازم نوم.\nونذكر مواصفات كل منتج في صفحته.",
      "Rahhal sells camping and trip gear: tents, backpacks, lanterns, cookware and sleeping gear.\nEvery product's page lists its specs.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو مقاس.", "Ask us about any product or size."),
  },
  faq: {
    line: L("المعدات والمقاسات والطلبات.", "Gear, sizes and orders."),
    items: [
      { question: L("أين أجد مواصفات المنتج؟", "Where do I find a product's specs?"), answer: L("مقاس كل منتج ووزنه وخامته مذكورة في صفحته.", "Each product's page lists its size, weight and material.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
      { question: L("ما طرق الدفع المتاحة؟", "How can I pay?"), answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "The available payment methods are shown at checkout.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.lakeTentWide, tall: PHOTOS.lakeTentTall },
    story: PHOTOS.tentView,
    features: [PHOTOS.gasLantern, PHOTOS.cookSet, PHOTOS.chair],
  },
};

const catalogue = demoStore({
  name: L("رحّال", "Rahhal"),
  description: L("خيام وحقائب وإضاءة وأدوات طهي للرحلات.", "Tents, packs, lights and cookware for trips."),
  categories: [
    ["camp", "تخييم", "Camp", PHOTOS.forestTent],
    ["cook", "طهي وحمل", "Cook & carry", PHOTOS.kettleStove],
    ["packs-light", "حقائب وإضاءة", "Packs & light", PHOTOS.pack],
    ["lanterns", "كشافات", "Lanterns", PHOTOS.ledLantern],
    ["coffee", "قهوة الرحلة", "Trip coffee", PHOTOS.coffeeStove],
    ["sleep", "لوازم النوم", "Sleep", PHOTOS.airPillow],
    ["chairs", "كراسي", "Chairs", PHOTOS.chair],
    ["coolers", "حقائب تبريد", "Cooler bags", PHOTOS.beachBags],
  ],
  // Newest first. The camp category (the home's carousel) holds four, priciest first it opens with the four-person tent.
  products: [
    ["two-person-dome-tent", "camp", "خيمة قبة لفردين", "Two-Person Dome Tent", PHOTOS.forestTent, 4200, { isFeatured: true, sold90: 96 }],
    ["trekking-pack-45l", "packs-light", "حقيبة ظهر ٤٥ لتر", "45 L Trekking Pack", PHOTOS.pack, 2650, { sold90: 60 }],
    ["gas-camp-lantern", "lanterns", "كشاف غاز للتخييم", "Gas Camp Lantern", PHOTOS.gasLantern, 950, { sold90: 84 }],
    ["rechargeable-led-lantern", "lanterns", "كشاف LED قابل للشحن", "Rechargeable LED Lantern", PHOTOS.ledLantern, 1250, { compareAtPrice: 1450, isFeatured: true, sold90: 120 }],
    ["camp-stove-kettle", "cook", "موقد رحلات وغلاية", "Camp Stove and Kettle", PHOTOS.kettleStove, 1800, { sold90: 48 }],
    ["trip-coffee-set", "coffee", "طقم قهوة الرحلة", "Trip Coffee Set", PHOTOS.coffeeStove, 1100, { sold90: 66 }],
    ["camp-cook-set", "cook", "طقم أواني طهي للتخييم", "Camp Cook Set", PHOTOS.cookSet, 890, { sold90: 52 }],
    ["air-pillow-pad", "sleep", "وسادة هوائية ومرتبة نوم", "Air Pillow and Sleeping Pad", PHOTOS.airPillow, 1350, { sold90: 40 }],
    ["folding-camp-chair", "chairs", "كرسي رحلات قابل للطي", "Folding Camp Chair", PHOTOS.chair, 780, { compareAtPrice: 900, sold90: 110 }],
    ["beach-cooler-bag", "coolers", "حقيبة تبريد للشاطئ", "Beach Cooler Bag", PHOTOS.beachBags, 650, { inStock: false, sold90: 70 }],
    ["lakeside-tent", "camp", "خيمة لأربعة أفراد", "Four-Person Tent", pexels(6271632, 900), 5600, { sold90: 18 }],
    ["tent-with-porch", "camp", "خيمة بمظلة أمامية", "Tent with Porch", pexels(6271630, 900), 4800, { sold90: 16 }],
    ["camp-chair-pair", "camp", "كرسيان للتخييم", "Camp Chair Pair", PHOTOS.chair, 1450, { sold90: 14 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
