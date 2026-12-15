/**
 * Nada's demo store and its own content (`nada` with no niche pack): Nada
 * Care, care products in simple steps.
 *
 * The catalog is the tree look's (v5) with no ratings (a template shows no
 * invented figures). `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree look (2026-10-21): dropper
 * bottles, amber oil and pump bottles, cream jars, olive soap bars and a ritual
 * set on plain surfaces. No people, no hands and no brand labels. No new
 * photo. Hero 12146904 (two face oil dropper bottles), about 8709569 (amber
 * pump bottles).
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
  faceOil: pexels(12146904, 900),
  faceOilHero: pexels(12146904, 1400),
  faceWash: pexels(6811698, 900),
  oliveSoap: pexels(6690863, 900),
  bodyOil: pexels(7795790, 900),
  hairOil: pexels(7796159, 900),
  ritualSet: pexels(8102128, 900),
  sheaButter: pexels(6690234, 900),
  calmSerum: pexels(4735943, 900),
  pumpTrio: pexels(8709569, 1200),
};

/** Nada Care's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("المكونات وطريقة الاستخدام في صفحة كل منتج", "Ingredients and use on every product page"),
    L("غسول وزيوت وصابون للعناية اليومية", "Cleansers, oils and soaps for daily care"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("زجاجتا زيت للوجه بقطّارة", "Two face oil dropper bottles"),
    eyebrow: L("الروتين", "The routine"),
    title: L("روتين عناية بخطوات بسيطة", "A care routine in simple steps"),
    line: L("غسول وتونر وزيوت وصابون، مع مكونات واضحة لكل منتج.", "Cleansers, toners, oils and soaps, with clear ingredients for each."),
    cta: L("تسوّق الروتين", "Shop the routine"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("المنتجات الأكثر طلبًا في المتجر.", "The most ordered products in the store.") },
  },
  trust: [
    { title: L("مكونات واضحة", "Clear ingredients"), line: L("قائمة المكونات مكتوبة لكل منتج.", "Ingredients listed for every product.") },
    { title: L("تشكيلة لكل خطوة", "A range for every step"), line: L("غسول وتونر وزيوت وصابون.", "Cleansers, toners, oils and soaps.") },
    { title: L("صور ومواصفات", "Photos and specs"), line: L("صور وأحجام واضحة لكل منتج.", "Clear photos and sizes for every product.") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن منتج أو طلب.", "With any question about a product or order.") },
  ],
  newsletter: {
    title: L("جديد المتجر في بريدك", "What is new, in your inbox"),
    line: L("رسالة شهرية عن المنتجات الجديدة.", "A monthly letter about new products."),
  },
  footer: { line: L("منتجات عناية بخطوات بسيطة.", "Care products in simple steps.") },
  about: {
    line: L("منتجات عناية بخطوات بسيطة.", "Care products in simple steps."),
    alt: L("زجاجات عسلية بمضخة بجانب مروحة ورقية", "Amber pump bottles beside a paper fan"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("روتين عناية بسيط", "A simple care routine"),
    text: L(
      "نختار منتجات العناية بعناية، ونكتب مكونات كل منتج وطريقة استخدامه.\nتشكيلة من الغسول والتونر والزيوت والصابون.",
      "We choose our care products carefully and list each one's ingredients and use.\nA range of cleansers, toners, oils and soaps.",
    ),
    more: L("تشكيلة من الغسول والتونر والزيوت والصابون.", "A range of cleansers, toners, oils and soaps."),
    cta: L("تسوّق الروتين", "Shop the routine"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or order."),
    heading: L("اسأل عن منتج", "Ask about a product"),
  },
  faq: {
    line: L("الروتين والمنتجات والطلبات.", "The routine, products and orders."),
    question: L("كيف أعرف طريقة استخدام المنتج؟", "How do I know how to use a product?"),
    answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it."),
    items: [
      { question: L("بأي منتج أبدأ؟", "Which product should I start with?"), answer: L("اقرأ وصف كل منتج وطريقة استخدامه، أو تواصل معنا لأي سؤال.", "Read each product's description and how to use it, or contact us with any question.") },
      { question: L("أين أجد مكونات المنتج؟", "Where can I find a product's ingredients?"), answer: L("مكونات كل منتج مكتوبة في صفحته.", "Each product's ingredients are listed on its page.") },
      { question: L("كيف أعرف طريقة استخدام المنتج؟", "How do I know how to use a product?"), answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.faceOilHero, tall: PHOTOS.faceOilHero }, story: PHOTOS.pumpTrio },
};

const catalogue = demoStore({
  name: L("ندى للعناية", "Nada Care"),
  description: L("منتجات عناية بخطوات بسيطة.", "Care products in simple steps."),
  categories: [
    ["face", "العناية بالوجه", "Face care", PHOTOS.faceOil],
    ["body", "العناية بالجسم", "Body care", PHOTOS.bodyOil],
    ["hair", "العناية بالشعر", "Hair care", PHOTOS.hairOil],
    ["sets", "أطقم", "Sets", PHOTOS.ritualSet],
    ["soap", "صابون", "Soap", PHOTOS.oliveSoap],
  ],
  products: [
    ["prickly-pear-face-oil", "face", "زيت التين الشوكي", "Prickly Pear Oil", PHOTOS.faceOil, 690, { isFeatured: true, sold90: 164 }],
    ["rose-water-face-wash", "face", "غسول ماء الورد", "Rose Water Face Wash", PHOTOS.faceWash, 320, { sold90: 120 }],
    ["olive-oil-soap-trio", "soap", "٣ قطع صابون زيت زيتون", "Olive Oil Soap Trio", PHOTOS.oliveSoap, 240, { sold90: 210 }],
    ["sesame-body-oil", "body", "زيت السمسم", "Sesame Oil", PHOTOS.bodyOil, 380, { sold90: 48 }],
    ["rosemary-hair-oil", "hair", "زيت إكليل الجبل للشعر", "Rosemary Hair Oil", PHOTOS.hairOil, 290, { compareAtPrice: 340, sold90: 188 }],
    ["full-ritual-set", "sets", "طقم الروتين الكامل", "Full Ritual Set", PHOTOS.ritualSet, 1290, { compareAtPrice: 1520, isFeatured: true, sold90: 62 }],
    ["shea-body-butter", "body", "زبدة الشيا", "Shea Butter", PHOTOS.sheaButter, 420, { sold90: 74 }],
    ["calm-serum", "face", "سيرم الوجه", "Face Serum", PHOTOS.calmSerum, 560, { sold90: 90 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
