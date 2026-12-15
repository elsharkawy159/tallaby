/**
 * Atara's demo store and its own content (`atara` with no niche pack): Attar
 * El Hay, a neighbourhood attar, the tree look's catalogue (Pexels, each
 * checked by eye 2026-10-21: bowls of ground spices with cinnamon, whole
 * spices and star anise, cinnamon sticks, cloves, dried thyme, grains in
 * small bowls, herbal tea, a dried fruit counter and pantry jars; no people,
 * no hands, no logos).
 *
 * Hero: the bowls of ground spices (32281706); story and about: the dried
 * fruit counter (11135641). Dropped from the tree look: the shop's street
 * address, the three buyer quotes and their areas, and the ratings (a
 * template states no seller's facts and no invented figures).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  groundBowls: pexels(32281706, 900),
  groundBowlsWide: pexels(32281706, 1600),
  wholeSpices: pexels(32281630, 900),
  cinnamon: pexels(14381804, 900),
  cloves: pexels(12142752, 900),
  thyme: pexels(6103377, 900),
  grains: pexels(7420513, 900),
  herbalTea: pexels(34344554, 900),
  driedFruit: pexels(11135641, 900),
  driedFruitWide: pexels(11135641, 1200),
  pantryJars: pexels(3737639, 900),
  refillShelf: pexels(4440173, 900),
};

/** Atara's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("توابل وأعشاب وحبوب في مكان واحد", "Spices, herbs and grains in one place"),
    L("الوزن والمكونات في صفحة كل منتج", "Weight and ingredients on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("توابل صحيحة ومطحونة وأعشاب وحبوب.", "Whole and ground spices, herbs and grains.") },
  hero: {
    alt: L("أطباق توابل مطحونة وعيدان قرفة", "Bowls of ground spices and cinnamon sticks"),
    eyebrow: L("توابل صحيحة ومطحونة", "Whole and ground spices"),
    title: L("توابل بنكهة أصيلة", "Spices full of flavour"),
    line: L("توابل صحيحة ومطحونة وخلطات جاهزة للمطبخ.", "Whole and ground spices and ready blends for the kitchen."),
    cta: L("تسوّق التوابل", "Shop spices"),
  },
  categories: { title: L("تسوّق بالرف", "Shop by shelf"), line: L("توابل وأعشاب وحبوب ومجففات.", "Spices, herbs, grains and dried fruit.") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("التوابل التي يطلبها العملاء أكثر.", "The spices customers order most.") } },
  story: {
    alt: L("رفوف فواكه مجففة ومكسرات", "Shelves of dried fruit and nuts"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("توابل مختارة بعناية", "Spices chosen with care"),
    text: L("نختار التوابل والأعشاب بعناية، ونعرض الوزن والمكونات بوضوح لكل منتج.", "We choose spices and herbs with care and show the weight and ingredients of every product."),
    cta: L("اعرف المزيد", "Read more"),
  },
  features: {
    eyebrow: L("على الرفوف", "On the shelves"),
    title: L("توابل وأعشاب وحبوب", "Spices, herbs and grains"),
    items: [
      { title: L("توابل صحيحة", "Whole spices"), line: L("قرفة وقرنفل وينسون نجمي.", "Cinnamon, cloves and star anise.") },
      { title: L("توابل مطحونة", "Ground spices"), line: L("كمون وكزبرة وبهارات مشكلة.", "Cumin, coriander and mixed spice.") },
      { title: L("أعشاب", "Herbs"), line: L("زعتر ونعناع وأعشاب للمشروبات.", "Thyme, mint and herbs for tea.") },
      { title: L("حبوب ومجففات", "Grains and dried fruit"), line: L("أرز وعدس وفواكه مجففة.", "Rice, lentils and dried fruit.") },
    ],
  },
  trust: [
    { title: L("الوزن واضح", "Clear weights"), line: L("لكل عبوة وزنها وسعرها", "Weight and price on every pack") },
    { title: L("المكونات مكتوبة", "Ingredients listed"), line: L("مكونات كل خلطة في صفحتها", "Every blend's ingredients on its page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد على الرفوف", "Hear what is new on the shelves"),
    line: L("نراسلك عند وصول توابل وخلطات جديدة.", "We write when new spices and blends arrive."),
  },
  about: {
    line: L("توابل وأعشاب وحبوب للمطبخ.", "Spices, herbs and grains for the kitchen."),
    alt: L("رفوف فواكه مجففة ومكسرات", "Shelves of dried fruit and nuts"),
    title: L("توابل مختارة بعناية", "Spices chosen with care"),
    text: L(
      "نختار التوابل والأعشاب بعناية، ونعرض الوزن والمكونات بوضوح لكل منتج.\nولأي سؤال عن منتج أو كمية، تواصل معنا.",
      "We choose spices and herbs with care and show the weight and ingredients of every product.\nFor any question about a product or a quantity, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن خلطة أو كمية.", "Ask about a blend or a quantity.") },
  faq: {
    line: L("التخزين والأوزان والطلب.", "Storage, weights and ordering."),
    items: [
      { question: L("كيف أحفظ التوابل؟", "How should I store spices?"), answer: L("في برطمان محكم الغلق بعيدًا عن الضوء والحرارة.", "In a closed jar away from light and heat.") },
      { question: L("أين أجد وزن العبوة ومكوناتها؟", "Where do I find a pack's weight and ingredients?"), answer: L("الوزن والمكونات مكتوبة في صفحة كل منتج.", "The weight and ingredients are on every product page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.groundBowlsWide, tall: PHOTOS.groundBowls }, story: PHOTOS.driedFruitWide },
};

export const DEMO = demoStore({
  name: L("عطار الحي", "Attar El Hay"),
  description: L("توابل صحيحة ومطحونة وأعشاب وحبوب.", "Whole and ground spices, herbs and grains."),
  categories: [
    ["whole-spices", "توابل صحيحة", "Whole spices", PHOTOS.cinnamon],
    ["spices", "توابل", "Spices", PHOTOS.groundBowls],
    ["pantry", "بقالة", "Pantry", PHOTOS.pantryJars],
    ["jars", "برطمانات", "Jars", PHOTOS.refillShelf],
    ["herbs", "أعشاب", "Herbs", PHOTOS.thyme],
    ["herbal-tea", "مشروبات أعشاب", "Herbal teas", PHOTOS.herbalTea],
    ["grains", "حبوب", "Grains", PHOTOS.grains],
    ["dried-fruit", "مجففات ومكسرات", "Dried fruit & nuts", PHOTOS.driedFruit],
  ],
  products: [
    ["spice-starter-set", "spices", "طقم توابل للمبتدئين", "Spice Starter Set", PHOTOS.wholeSpices, 210, { isFeatured: true, sold90: 180 }],
    ["rice-lentils-pasta", "pantry", "أرز وعدس ومعكرونة", "Rice, Lentils & Pasta", PHOTOS.pantryJars, 280, { isFeatured: true, sold90: 96 }],
    ["refill-jars", "jars", "برطمانات قابلة لإعادة التعبئة", "Refill Jars", PHOTOS.refillShelf, 160, { isFeatured: true, sold90: 40 }],
    ["baharat-mix", "spices", "بهارات مشكلة ٢٥٠ جم", "Baharat Mix, 250 g", PHOTOS.groundBowls, 95, { compareAtPrice: 120, sold90: 210 }],
    ["cinnamon-sticks", "whole-spices", "قرفة عيدان ١٠٠ جم", "Cinnamon Sticks, 100 g", PHOTOS.cinnamon, 60, { sold90: 150 }],
    ["whole-cloves", "whole-spices", "قرنفل صحيح ٥٠ جم", "Whole Cloves, 50 g", PHOTOS.cloves, 55, { sold90: 90 }],
    ["whole-spice-mix", "whole-spices", "توابل صحيحة مشكلة ٢٥٠ جم", "Whole Spice Mix, 250 g", PHOTOS.wholeSpices, 130, { sold90: 64 }],
    ["dried-thyme", "herbs", "زعتر مجفف ١٠٠ جم", "Dried Thyme, 100 g", PHOTOS.thyme, 45, { sold90: 120 }],
    ["grain-sampler", "grains", "حبوب مشكلة", "Grain Sampler", PHOTOS.grains, 150, { sold90: 44 }],
    ["herbal-tea", "herbal-tea", "شاي أعشاب مشكل", "Herbal Tea Mix", PHOTOS.herbalTea, 85, { sold90: 70 }],
    ["dried-fruit", "dried-fruit", "فواكه مجففة ومكسرات", "Dried Fruit & Nuts", PHOTOS.driedFruit, 240, { inStock: false, sold90: 60 }],
  ],
});
