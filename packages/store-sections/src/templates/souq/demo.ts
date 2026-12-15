/**
 * Souq's demo store and its own content (`souq` with no niche pack): Salla, a
 * neighbourhood supermarket, the tree look's catalogue (Pexels, each checked
 * by eye 2026-10-23: fruit bowls on a counter, a crusty loaf, spice and
 * pantry jars, a market basket, fresh herbs, eggs, milk bottles, white cheese
 * and lemons; no people, no hands, no logos). The demo shop is no longer
 * called Souq: the theme's name may not sit in its own copy.
 *
 * The slideshow keeps the tree look's three banners (fruit bowls, the loaf,
 * the spice shelf). Banner: the herbs (4113927, wide); story and about: the
 * basket of fruit (16999667). Dropped from the tree look: the delivery zones
 * with times and fees, the free-delivery line and the support hours (a
 * template promises no service). Ratings are gone (a template shows no
 * invented figures).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

const PHOTOS = {
  produceBanner: pexels(10821202, 1600),
  bakeryBanner: pexels(4881596, 1600),
  pantryBanner: pexels(458796, 1600),
  herbsWide: pexels(4113927, 1600),
  basket: pexels(16999667, 900),
  fruitBowls: pexels(10821202, 900),
  loaf: pexels(4881596, 900),
  pantry: pexels(3737639, 900),
  spices: pexels(458796, 900),
  herbs: pexels(4113927, 900),
  eggs: pexels(4110225, 900),
  milk: pexels(4578396, 900),
  cheese: pexels(36570893, 900),
  lemons: pexels(31428126, 900),
};

/** Souq's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خضار وفاكهة ومخبوزات وبقالة", "Fruit, veg, bakery and pantry"),
    L("الوزن والسعر واضحان لكل منتج", "Clear weight and price for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  // The slides' buttons go to these, in order.
  nav: [
    { label: L("خضار وفاكهة", "Fruit & veg"), href: search("فاكهة") },
    { label: L("مخبوزات", "Bakery"), href: search("خبز") },
    { label: L("بقالة", "Pantry"), href: search("بقالة") },
  ],
  footer: { line: L("خضار وفاكهة ومخبوزات وبقالة يومية.", "Fruit, veg, bakery and everyday groceries.") },
  hero: {
    alt: L("طبقا فاكهة على رخام المطبخ", "Two bowls of fruit on a kitchen counter"),
    eyebrow: L("خضار وفاكهة", "Fruit & veg"),
    title: L("خضار وفاكهة بالوزن", "Fruit and veg by weight"),
    line: L("اختر الوزن الذي يناسبك من كل صنف.", "Choose the weight you need of each one."),
    cta: L("تسوّق الخضار والفاكهة", "Shop fruit & veg"),
  },
  slides: [
    {
      alt: L("رغيف خبز محمّر على خلفية داكنة", "A crusty loaf on a dark background"),
      eyebrow: L("المخبوزات", "Bakery"),
      title: L("خبز ومخبوزات متنوعة", "Breads and bakes"),
      line: L("خبز بلدي وفينو وساوردو.", "Baladi, fino and sourdough."),
      cta: L("تسوّق المخبوزات", "Shop bakery"),
    },
    {
      alt: L("برطمانات توابل وحبوب على رف خشب", "Jars of spices and grains on a wooden shelf"),
      eyebrow: L("البقالة", "Pantry"),
      title: L("أساسيات المطبخ", "Kitchen basics"),
      line: L("أرز ومكرونة وتوابل.", "Rice, pasta and spices."),
      cta: L("تسوّق البقالة", "Shop pantry"),
    },
  ],
  categories: { title: L("الأقسام", "Aisles"), line: L("خضار وفاكهة ومخبوزات وألبان وبقالة.", "Fruit, veg, bakery, dairy and pantry.") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("ما يضيفه العملاء إلى سلتهم كل أسبوع.", "What shoppers add to their basket each week.") } },
  banner: {
    alt: L("حزم أعشاب خضراء على طاولة", "Bunches of green herbs on a table"),
    eyebrow: L("ورقيات", "Greens"),
    title: L("ورقيات وأعشاب للمطبخ", "Greens and herbs for the kitchen"),
    line: L("بقدونس وشبت ونعناع وجرجير، بالحزمة.", "Parsley, dill, mint and rocket, by the bunch."),
    cta: L("تسوّق الورقيات", "Shop greens"),
  },
  trust: [
    { title: L("الوزن واضح", "Clear weights"), line: L("لكل منتج وزنه وسعره", "Weight and price on every product") },
    { title: L("أقسام كثيرة", "Many aisles"), line: L("خضار ومخبوزات وألبان وبقالة", "Produce, bakery, dairy and pantry") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease") },
  newsletter: {
    title: L("اعرف الجديد في الأقسام", "Hear what is new in the aisles"),
    line: L("نراسلك عند وصول أصناف جديدة.", "We write when new products arrive."),
  },
  about: {
    line: L("خضار وفاكهة ومخبوزات وبقالة يومية.", "Fruit, veg, bakery and everyday groceries."),
    alt: L("سلة خوص بها فاكهة وزهور", "A wicker basket of fruit and flowers"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("البقالة كلها في هاتفك", "Your groceries on your phone"),
    text: L(
      "نختار الخضار والفاكهة والمخبوزات والبقالة، ونعرض وزن وسعر كل منتج بوضوح.\nولأي سؤال عن منتج أو طلب، تواصل معنا.",
      "We choose fruit, veg, bakery and pantry goods, and show every product's weight and price clearly.\nFor any question about a product or an order, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن منتج لم تجده.", "Ask about a product you cannot find."),
  },
  faq: {
    line: L("الطلب والأوزان والاستبدال.", "Ordering, weights and exchanges."),
    items: [
      { question: L("كيف أعرف وزن المنتج؟", "How do I know a product's weight?"), answer: L("الوزن أو العدد مكتوب في اسم كل منتج وصفحته.", "The weight or count is in each product's name and on its page.") },
      { question: L("ماذا لو كان منتج ناقصًا من الطلب؟", "What if an item is missing?"), answer: L("تواصل معنا لأي مشكلة في طلبك.", "Contact us about any problem with your order.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.produceBanner, tall: PHOTOS.fruitBowls },
    slides: [PHOTOS.bakeryBanner, PHOTOS.pantryBanner],
    banner: PHOTOS.herbsWide,
    story: PHOTOS.basket,
  },
};

export const DEMO = demoStore({
  name: L("سلّة", "Salla"),
  description: L("خضار وفاكهة ومخبوزات وبقالة يومية.", "Fruit, veg, bakery and everyday groceries."),
  categories: [
    ["produce", "خضار وفاكهة", "Fruit & veg", PHOTOS.basket],
    ["bakery", "مخبوزات", "Bakery", PHOTOS.loaf],
    ["pantry", "بقالة", "Pantry", PHOTOS.pantry],
    ["dairy", "ألبان وبيض", "Dairy & eggs", PHOTOS.eggs],
  ],
  products: [
    ["fresh-sourdough", "bakery", "خبز ساوردو", "Fresh Sourdough", PHOTOS.loaf, 95, { isFeatured: true, sold90: 240 }],
    ["fruit-basket", "produce", "سلة فاكهة", "Fruit Basket", PHOTOS.basket, 260, { sold90: 180 }],
    ["pantry-pack", "pantry", "مجموعة بقالة", "Pantry Pack", PHOTOS.pantry, 280, { compareAtPrice: 320, sold90: 96 }],
    ["spice-set", "pantry", "طقم توابل", "Spice Set", PHOTOS.spices, 210, { sold90: 30 }],
    ["greens-bundle", "produce", "باقة ورقيات", "Greens Bundle", PHOTOS.herbs, 140, { sold90: 61 }],
    ["farm-eggs-12", "dairy", "بيض بلدي ١٢ بيضة", "Farm Eggs, 12", PHOTOS.eggs, 85, { sold90: 300 }],
    ["fresh-milk", "dairy", "حليب طازج ١ لتر", "Fresh Milk, 1 L", PHOTOS.milk, 45, { sold90: 280 }],
    ["white-cheese", "dairy", "جبن أبيض ٥٠٠ جم", "White Cheese, 500 g", PHOTOS.cheese, 110, { sold90: 150 }],
    // Sold out, so it sits below the first eight best sellers (the main grid's four must all be buyable).
    ["lemons-1kg", "produce", "ليمون ١ كيلو", "Lemons, 1 kg", PHOTOS.lemons, 30, { compareAtPrice: 40, inStock: false, sold90: 20 }],
    ["mixed-fruit-bowl", "produce", "تشكيلة فاكهة", "Mixed Fruit Selection", PHOTOS.fruitBowls, 220, { sold90: 18 }],
  ],
});
