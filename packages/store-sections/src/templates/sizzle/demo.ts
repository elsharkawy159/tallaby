/**
 * Sizzle's demo store and its own content (`sizzle` with no niche pack):
 * Sekka Grill, burgers, shawarma and pizza, the tree look's catalogue
 * (Pexels, each checked by eye 2026-10-20: burgers, shawarma wraps, pizzas
 * and fries; no people, hands or brand marks).
 *
 * Hero: the chicken burger (11354487) and, inside the headline, the shawarma
 * wraps (40262789). Kitchen: the burger and fries, the toasted shawarma and
 * the stone-oven pizza. Dropped from the tree look: the six buyer quotes
 * with names and areas, "made to order" and the ratings (no invented
 * figures, no promised service).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

const PHOTOS = {
  doubleBurger: pexels(4109233, 900),
  burgerTray: pexels(23091813, 900),
  cheeseburger: pexels(9268664, 900),
  chickenBurger: pexels(11354487, 900),
  chickenBurgerWide: pexels(11354487, 1600),
  burgerFries: pexels(34407059, 900),
  shawarmaFoil: pexels(29306505, 900),
  shawarmaWraps: pexels(40262789, 900),
  shawarmaHalves: pexels(5779364, 900),
  margherita: pexels(31596394, 900),
  basilPizza: pexels(6223186, 900),
  stonePizza: pexels(35068608, 900),
  pepperoni: pexels(12557605, 900),
};

/** Sizzle's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("برجر وشاورما وبيتزا", "Burgers, shawarma and pizza"),
    L("المكونات في صفحة كل وجبة", "Ingredients on every meal's page"),
    L("اطلب بسهولة من هاتفك", "Order easily from your phone"),
  ],
  // The hero's chips, in order.
  nav: [
    { label: L("برجر", "Burgers"), href: search("برجر") },
    { label: L("شاورما", "Shawarma"), href: search("شاورما") },
    { label: L("بيتزا", "Pizza"), href: search("بيتزا") },
    { label: L("وجبات", "Combos"), href: search("وجبة") },
  ],
  footer: { line: L("برجر سماش وشاورما على الفحم وبيتزا من فرن حجري.", "Smash burgers, charcoal shawarma and stone-baked pizza.") },
  hero: {
    alt: L("برجر دجاج مقرمش", "A crispy chicken burger"),
    eyebrow: L("برجر وشاورما وبيتزا", "Burgers, shawarma, pizza"),
    title: L("برجر سماش", "Smash burgers,"),
    line: L("قائمة برجر وشاورما وبيتزا بمكونات واضحة لكل وجبة.", "A menu of burgers, shawarma and pizza, with clear ingredients for every meal."),
    cta: L("اطلب الآن", "Order now"),
  },
  custom: {
    "hero-mid": L("وشاورما على الفحم", "charcoal shawarma"),
    "hero-end": L("وبيتزا من فرن حجري.", "and stone-oven pizza."),
  },
  categories: { title: L("ماذا تريد أن تطلب؟", "What would you like?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الوجبات الأكثر طلبًا في القائمة.", "The most ordered meals on the menu.") } },
  features: {
    eyebrow: L("مطبخنا", "Our kitchen"),
    title: L("كيف نُعدّ وجباتنا", "How our meals are made"),
    items: [
      { title: L("برجر سماش", "Smash burgers"), line: L("لحم يُضغط رقيقًا على صاج ساخن ليصبح طرفه مقرمشًا.", "Beef pressed thin on a hot plate for a crispy edge."), alt: L("برجر مع بطاطس مقلية", "A burger with fries") },
      { title: L("شاورما على الفحم", "Charcoal shawarma"), line: L("دجاج ولحم متبّل يُشوى على الفحم.", "Marinated chicken and beef grilled over charcoal."), alt: L("أنصاف ساندويتش شاورما محمّصة", "Halves of a toasted shawarma wrap") },
      { title: L("بيتزا فرن الحجر", "Stone-oven pizza"), line: L("عجينة تُخبز في فرن حجري حتى تصبح هشة ومحمّرة.", "Dough baked in a stone oven until light and blistered."), alt: L("بيتزا من فرن حجري على رخام", "A stone-oven pizza on marble") },
    ],
  },
  newsletter: {
    title: L("اعرف الجديد في القائمة", "Hear what is new on the menu"),
    line: L("نراسلك عند إضافة وجبات جديدة.", "We write when new meals join the menu."),
  },
  about: {
    line: L("برجر وشاورما وبيتزا.", "Burgers, shawarma and pizza."),
    alt: L("بيتزا من فرن حجري على رخام", "A stone-oven pizza on marble"),
    title: L("برجر وشاورما وبيتزا", "Burgers, shawarma and pizza"),
    text: L(
      "برجر سماش، وشاورما متبّلة على الفحم، وبيتزا من فرن حجري.\nولأي سؤال عن القائمة أو طلبك، تواصل معنا.",
      "Smash burgers, marinated charcoal shawarma and stone-oven pizza.\nFor any question about the menu or your order, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن وجبة أو طلب.", "Ask about a meal or an order.") },
  faq: {
    line: L("التوصيل والطلب والمكونات.", "Delivery, ordering and ingredients."),
    items: [
      { question: L("كم يستغرق التوصيل؟", "How long does delivery take?"), answer: L("تظهر مدة التوصيل وتكلفته عند إتمام الطلب.", "Delivery time and cost are shown at checkout.") },
      { question: L("إلى أين يتوفر التوصيل؟", "Where do you deliver?"), answer: L("تظهر مناطق التوصيل المتاحة عند إتمام الطلب.", "Available delivery areas are shown at checkout.") },
      { question: L("أين أجد مكونات الوجبة؟", "Where are a meal's ingredients?"), answer: L("مكونات كل وجبة مكتوبة في صفحتها.", "Every meal's ingredients are on its page.") },
      { question: L("ماذا لو وصل الطلب غير صحيح؟", "What if the order arrives wrong?"), answer: L("تواصل معنا لأي مشكلة في طلبك.", "Contact us about any problem with your order.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.chickenBurgerWide, tall: PHOTOS.chickenBurger },
    slides: [PHOTOS.shawarmaWraps],
    features: [PHOTOS.burgerFries, PHOTOS.shawarmaHalves, PHOTOS.stonePizza],
    story: PHOTOS.stonePizza,
  },
};

export const DEMO = demoStore({
  name: L("سكة جريل", "Sekka Grill"),
  description: L("برجر سماش وشاورما على الفحم وبيتزا في فرن حجر.", "Smash burgers, charcoal shawarma and stone-baked pizza."),
  categories: [
    ["burgers", "برجر", "Burgers", PHOTOS.cheeseburger],
    ["shawarma", "شاورما", "Shawarma", PHOTOS.shawarmaFoil],
    ["pizza", "بيتزا", "Pizza", PHOTOS.basilPizza],
    ["combos", "وجبات مجمّعة", "Combos & boxes", PHOTOS.burgerTray],
  ],
  products: [
    ["double-smash-burger", "burgers", "برجر سماش مزدوج", "Double Smash Burger", PHOTOS.doubleBurger, 185, { isFeatured: true, sold90: 1240 }],
    ["classic-cheeseburger", "burgers", "برجر بالجبن كلاسيكي", "Classic Cheeseburger", PHOTOS.cheeseburger, 145, { sold90: 860 }],
    ["crispy-chicken-burger", "burgers", "برجر دجاج مقرمش", "Crispy Chicken Burger", PHOTOS.chickenBurger, 135, { sold90: 310 }],
    ["chicken-shawarma-wrap", "shawarma", "ساندويتش شاورما دجاج", "Chicken Shawarma Wrap", PHOTOS.shawarmaFoil, 95, { isFeatured: true, sold90: 1580 }],
    ["shawarma-duo", "shawarma", "ساندويتشان شاورما", "Shawarma Duo", PHOTOS.shawarmaWraps, 180, { sold90: 420 }],
    ["toasted-shawarma", "shawarma", "شاورما محمّصة", "Toasted Shawarma", PHOTOS.shawarmaHalves, 110, { sold90: 230 }],
    ["margherita-pizza", "pizza", "بيتزا مارجريتا", "Margherita Pizza", PHOTOS.margherita, 160, { sold90: 690 }],
    ["pepperoni-pizza", "pizza", "بيتزا بيبروني", "Pepperoni Pizza", PHOTOS.pepperoni, 190, { compareAtPrice: 220, sold90: 510 }],
    ["family-box", "combos", "وجبة العائلة", "Family Box", PHOTOS.burgerTray, 620, { compareAtPrice: 740, sold90: 380 }],
    ["burger-fries-meal", "combos", "وجبة برجر وبطاطس", "Burger & Fries Meal", PHOTOS.burgerFries, 199, { sold90: 940 }],
  ],
});
