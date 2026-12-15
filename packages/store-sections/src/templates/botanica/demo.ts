/**
 * Sage's demo store and its own content (`botanica` with no niche pack):
 * Nile Botanics, natural oils and handmade soap.
 *
 * The catalog is the tree look's (v7) with two changes: no ratings (a template
 * shows no invented figures), and the Prickly Pear Face Oil is gone with its
 * photo (10819538 shows fingertips, as Pure found). `sold90` only orders the
 * best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree look (2026-10-20):
 * rosemary, amber oil bottles, handmade soaps and rose water. No people, hands
 * or brand labels. No new photo. Hero 17679558 (rosemary pots on a wooden
 * stand); the making's steps: the plant 17677894 (a rosemary field), the press
 * 5682924 (a row of oils), the bottle 6694145 (amber bottles); about 135168.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no results or medical
 * claims, no invented reviews or counts. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  rosemaryPots: pexels(17679558, 1400),
  rosemaryField: pexels(17677894, 900),
  rosemaryTin: pexels(135168, 900),
  aboutTin: pexels(135168, 1200),
  amberBottles: pexels(6694145, 900),
  oilRow: pexels(5682924, 900),
  oilsDisplay: pexels(6693946, 900),
  eucalyptusOil: pexels(4857813, 900),
  soapRow: pexels(6621470, 900),
  soapMix: pexels(6930879, 900),
  soapStack: pexels(3735152, 900),
  roseWater: pexels(18331626, 900),
};

/** Nile Botanics' own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("المكونات مكتوبة في صفحة كل منتج", "Ingredients on every product page"),
    L("زيوت وصابون بأحجام مختلفة", "Oils and soaps in several sizes"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("أصص روزماري على رف خشب", "Rosemary pots on a wooden stand"),
    eyebrow: L("عناية طبيعية", "Natural care"),
    title: L("زيوت طبيعية وصابون يدوي", "Natural oils and handmade soap"),
    line: L("زيوت روزماري وسمسم معصورة على البارد.", "Rosemary and sesame oils, cold-pressed."),
    cta: L("تسوّق كل المنتجات", "Shop all"),
  },
  categories: { title: L("عمّ تبحث؟", "What are you looking for?") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("الزيوت والصابون الأكثر طلبًا في المتجر.", "The most ordered oils and soaps in the store.") },
  },
  // The making: three steps, each with its photo (`photos.features`).
  features: {
    eyebrow: L("كيف تُصنع", "How it is made"),
    title: L("من النبتة إلى العبوة", "From plant to bottle"),
    items: [
      { title: L("النبتة", "The plant"), line: L("روزماري وسمسم وأعشاب مختارة.", "Rosemary, sesame and chosen herbs."), alt: L("حقل روزماري أخضر", "A green rosemary field") },
      { title: L("العصر", "The press"), line: L("زيوت معصورة على البارد.", "Oils pressed cold."), alt: L("صف من زجاجات الزيت", "A row of oil bottles") },
      { title: L("التعبئة", "The bottle"), line: L("في عبوات زجاجية عسلية اللون.", "In amber glass bottles."), alt: L("زجاجات زيت عسلية اللون", "Amber oil bottles") },
    ],
  },
  // What sets the products apart (`trust`, under `promises.title`).
  promises: { title: L("ما يميز منتجاتنا", "What sets our products apart") },
  trust: [
    { title: L("مكونات قليلة", "Few ingredients"), line: L("قائمة المكونات مكتوبة على كل عبوة.", "Every bottle lists its ingredients.") },
    { title: L("أحجام متعددة", "Several sizes"), line: L("عبوات بأحجام مختلفة لكل منتج.", "Several sizes for every product.") },
    { title: L("معصور على البارد", "Cold-pressed"), line: L("زيوت معصورة على البارد بكميات صغيرة.", "Oils cold-pressed in small batches.") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن منتج.", "Contact us with any question about a product.") },
  ],
  newsletter: {
    title: L("رسالة كل شهر", "A monthly letter"),
    line: L("مرة كل شهر نكتب عن الزيوت والصابون الجديد في المتجر.", "Once a month we write about the new oils and soaps in the store."),
  },
  footer: { line: L("زيوت معصورة على البارد وصابون طبيعي.", "Cold-pressed oils and natural soap.") },
  about: {
    line: L("زيوت طبيعية وصابون يدوي للعناية اليومية.", "Natural oils and handmade soap for everyday care."),
    alt: L("نبتة روزماري في أصيص صفيح", "A rosemary plant in a tin pot"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("زيوت طبيعية معصورة على البارد", "Natural cold-pressed oils"),
    text: L(
      "نختار زيوت الروزماري والسمسم المعصورة على البارد، ونكتب مكونات كل منتج بوضوح.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose cold-pressed rosemary and sesame oils and list every product's ingredients clearly.\nContact us with any question about our products.",
    ),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("تسوّق كل المنتجات", "Shop all"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو طريقة استخدامه.", "Ask us about any product or how to use it."),
    heading: L("اسألنا عن أي منتج", "Ask us about any product"),
  },
  faq: {
    line: L("المكونات والأحجام والطلبات.", "Ingredients, sizes and orders."),
    question: L("أين أجد مكونات كل منتج؟", "Where can I find each product's ingredients?"),
    answer: L("تجد قائمة المكونات في صفحة كل منتج وعلى عبوته.", "Each product's page and bottle list its ingredients."),
    items: [
      { question: L("أين أجد مكونات كل منتج؟", "Where can I find each product's ingredients?"), answer: L("تجد قائمة المكونات في صفحة كل منتج وعلى عبوته.", "Each product's page and bottle list its ingredients.") },
      { question: L("كيف أستخدم زيت الشعر؟", "How do I use the hair oil?"), answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.rosemaryPots, tall: PHOTOS.rosemaryPots },
    story: PHOTOS.aboutTin,
    features: [PHOTOS.rosemaryField, PHOTOS.oilRow, PHOTOS.amberBottles],
  },
};

const catalogue = demoStore({
  name: L("نايل بوتانكس", "Nile Botanics"),
  description: L("زيوت معصورة على البارد وصابون طبيعي.", "Cold-pressed oils and natural soap."),
  categories: [
    ["hair", "زيوت الشعر", "Hair oils", PHOTOS.amberBottles],
    ["body", "عناية الجسم", "Body care", PHOTOS.soapMix],
    ["face", "عناية الوجه", "Face care", PHOTOS.roseWater],
    ["sets", "أطقم الروتين", "Ritual sets", PHOTOS.oilsDisplay],
    ["soap", "صابون طبيعي", "Natural soap", PHOTOS.soapStack],
    ["herbs", "أعشاب", "Dried herbs", PHOTOS.rosemaryTin],
  ],
  // Newest first. Best sellers (`sold90`): the rosemary oil, the soap trio, the rose water and the black seed oil.
  products: [
    ["rosemary-hair-oil", "hair", "زيت شعر روزماري", "Rosemary Hair Oil", PHOTOS.amberBottles, 420, { isFeatured: true, sold90: 520 }],
    ["black-seed-hair-oil", "hair", "زيت شعر حبة البركة", "Black Seed Hair Oil", PHOTOS.oilRow, 390, { sold90: 120 }],
    ["eucalyptus-hair-oil", "hair", "زيت شعر بالكافور", "Eucalyptus Hair Oil", PHOTOS.eucalyptusOil, 360, { sold90: 66 }],
    ["hair-oil-trio", "hair", "ثلاثي زيوت الشعر", "Hair Oil Trio", PHOTOS.oilsDisplay, 990, { sold90: 41 }],
    ["sesame-body-oil", "body", "زيت جسم سمسم", "Sesame Body Oil", PHOTOS.eucalyptusOil, 380, { sold90: 88 }],
    ["olive-oil-soap-trio", "soap", "٣ قطع صابون بزيت الزيتون", "Olive Oil Soap Trio", PHOTOS.soapRow, 240, { compareAtPrice: 290, sold90: 206 }],
    ["siwa-soap-selection", "soap", "تشكيلة صابون سيوة", "Siwa Soap Selection", PHOTOS.soapStack, 320, { sold90: 74 }],
    ["rose-water-toner", "face", "تونر ماء ورد", "Rose Water Toner", PHOTOS.roseWater, 260, { sold90: 173 }],
    ["full-ritual-set", "sets", "طقم الروتين الكامل", "Full Ritual Set", PHOTOS.oilsDisplay, 1350, { compareAtPrice: 1590, isFeatured: true, sold90: 64 }],
    ["dried-rosemary-tin", "herbs", "علبة روزماري مجفف", "Dried Rosemary Tin", PHOTOS.rosemaryTin, 150, { sold90: 95 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
