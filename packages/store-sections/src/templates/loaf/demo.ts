/**
 * Loaf's demo store and its own content (`loaf` with no niche pack): Loaf &
 * Co., a small bakery of loaves, pastries and buns.
 *
 * The catalog is the tree look's (v7) photos, with these changes: no ratings
 * (a template shows no invented figures; `rating: null` as Pure's), no
 * weekly subscription (a service the seller may not offer) and its category,
 * no breakfast category: the croissant-and-coffee plate is a pastry, the
 * loaves-and-rolls photo (the old subscription's) is a bread box in its own
 * category, and the loaves are one category of three, the one the home's rail
 * shows (home.ts). `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20) and again for
 * this one (2026-12-13): loaves, croissants and buns on boards, trays and
 * linen, no people, hands or brand marks. No new photo. Hero 30890566 (the
 * sourdough on a board, wide) with 27418961 (the scored loaf, tall) on a
 * phone, story 8633662 (loaves and rolls), the how-to-order band's wide photo
 * 28354523 (a white loaf beside a scoop of wheat), category tiles from the
 * products. Each photo is also a product's, as in the tree look.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the bakes, no services, no claims of
 * freshness, timing or recipe the seller might not keep. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  sourdough: pexels(30890566, 900),
  sourdoughWide: pexels(30890566, 1800),
  scored: pexels(27418961, 900),
  scoredTall: pexels(27418961, 1000),
  rustic: pexels(28354523, 900),
  rusticWide: pexels(28354523, 1800),
  loavesBuns: pexels(8633662, 900),
  loavesBunsStory: pexels(8633662, 1200),
  croissants: pexels(20002837, 900),
  croissantCoffee: pexels(34800842, 900),
  briocheBoard: pexels(20200307, 900),
  sesameBuns: pexels(38433899, 900),
};

/** Loaf & Co.'s own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("مكونات كل منتج مذكورة في صفحته", "Every product's ingredients are on its page")],
  hero: {
    alt: L("رغيف خبز ساوردو", "A sourdough loaf"),
    title: L("خبز ومعجنات", "Bread and pastries"),
    line: L("أرغفة ساوردو وكرواسون وبريوش.", "Sourdough loaves, croissants and brioche."),
    cta: L("تسوّق المخبوزات", "Shop our bakes"),
  },
  categories: { title: L("من الفرن", "Out of the oven") },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Most ordered"),
      line: L("أكثر أربعة منتجات طلبًا في المخبز.", "The four most ordered bakes."),
    },
  },
  story: {
    alt: L("أرغفة ساوردو وخبز صغير على قماش", "Sourdough loaves and rolls on linen"),
    eyebrow: L("في كل منتج", "On every product"),
    title: L("خبز ومعجنات من الفرن", "Bread and pastries from the oven"),
    text: L(
      "نذكر مكونات كل منتج ووزنه في صفحته، لتختار ما يناسبك.",
      "Each product's page lists its ingredients and weight, so you can choose what suits you.",
    ),
    cta: L("تسوّق الآن", "Shop now"),
  },
  // The how-to-order band's wide photo (the kit's banner photo and its alt).
  banner: { alt: L("رغيف أبيض بجانب مغرفة قمح على دقيق", "A white loaf beside a scoop of wheat on flour") },
  newsletter: {
    title: L("أخبار المخبز", "Bakery news"),
    line: L("رسالة عن المخبوزات الجديدة.", "A letter about new bakes."),
  },
  footer: { line: L("أرغفة ساوردو ومعجنات وبريوش.", "Sourdough loaves, pastries and brioche.") },
  about: {
    line: L("مخبز أرغفة ساوردو ومعجنات.", "A bakery of sourdough loaves and pastries."),
    alt: L("أرغفة ساوردو وخبز صغير على قماش", "Sourdough loaves and rolls on linen"),
    title: L("خبز ومعجنات من فرننا", "Bread and pastries from our oven"),
    text: L(
      "نخبز أرغفة الساوردو والكرواسون والبريوش.\nونذكر مكونات كل منتج ووزنه في صفحته.",
      "We bake sourdough loaves, croissants and brioche.\nEvery product's page lists its ingredients and weight.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو طلب كبير.", "Ask us about any product or a large order."),
  },
  faq: {
    line: L("الطلبات والمكونات.", "Orders and ingredients."),
    items: [
      { question: L("أين أجد مكونات المنتج؟", "Where do I find a product's ingredients?"), answer: L("مكونات كل منتج مذكورة في صفحته.", "Each product's ingredients are on its page.") },
      { question: L("هل يمكنني طلب كمية كبيرة؟", "Can I order a large quantity?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.sourdoughWide, tall: PHOTOS.scoredTall }, story: PHOTOS.loavesBunsStory, banner: PHOTOS.rusticWide },
};

const catalogue = demoStore({
  name: L("لوف آند كو", "Loaf & Co."),
  description: L("أرغفة ساوردو ومعجنات وبريوش.", "Sourdough loaves, pastries and brioche."),
  categories: [
    ["pastries", "المعجنات", "Pastries", PHOTOS.croissants],
    ["buns", "البريوش والخبز الصغير", "Brioche & buns", PHOTOS.sesameBuns],
    ["boxes", "علب المخبوزات", "Bakery boxes", PHOTOS.loavesBuns],
    ["loaves", "الأرغفة", "Loaves", PHOTOS.sourdough],
  ],
  // Newest first. Best sellers (`sold90`): the sourdough, the croissant, the brioche and the croissant plate; the library
  // grid shows the next four. The loaves are the 4th category, the home's rail: priciest first, it opens with the scored loaf.
  products: [
    ["country-sourdough", "loaves", "رغيف ساوردو بلدي", "Country Sourdough Loaf", PHOTOS.sourdough, 120, { isFeatured: true, sold90: 640 }],
    ["butter-croissant", "pastries", "كرواسون بالزبدة", "Butter Croissant", PHOTOS.croissants, 45, { sold90: 520 }],
    ["brioche-buns", "buns", "٤ قطع بريوش", "Brioche Buns, 4 Pieces", PHOTOS.briocheBoard, 120, { sold90: 300 }],
    ["croissant-coffee", "pastries", "كرواسون مع قهوة", "Croissant with Coffee", PHOTOS.croissantCoffee, 95, { sold90: 200 }],
    ["scored-wheat-loaf", "loaves", "رغيف قمح منقوش", "Scored Wheat Loaf", PHOTOS.scored, 140, { sold90: 60 }],
    ["rustic-white", "loaves", "رغيف أبيض ريفي", "Rustic White Loaf", PHOTOS.rustic, 110, { sold90: 150 }],
    ["sesame-buns", "buns", "٦ قطع خبز بالسمسم", "Sesame Buns, 6 Pieces", PHOTOS.sesameBuns, 75, { inStock: false, sold90: 70 }],
    ["bread-box", "boxes", "علبة أرغفة وخبز صغير", "Loaves and Rolls Box", PHOTOS.loavesBuns, 260, { sold90: 110 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
