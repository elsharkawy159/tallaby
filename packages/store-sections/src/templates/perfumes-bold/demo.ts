/**
 * Shaza's demo store and its own content (`perfumes-bold` with no niche pack).
 *
 * The catalog is the tree look's (v3), unchanged but for its ratings: a
 * template shows no invented figures, so every `rating` is null. `sold90` only
 * orders the best sellers; it is never shown.
 *
 * Photos and video: Pexels, checked 2026-11-11 for the tree look: white-studio
 * packshots for the products, no people, no brand names, none used twice. No
 * new photo. Hero: the poster of video 8447362 (a crystal-capped bottle beside
 * a vase against a red wall; the video itself is not drawn, since a kit
 * setting binds only photos). The bottle explained in parts 20419734, the
 * saffron band 10487658, about 8450207. Category tiles: women 40618550, men
 * 8789603, oud 11435366, home 7795826, gifts 36482359. The spotlight photo of
 * the tree look (8284238) is not used.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

/**
 * A packshot cropped to the 3:4 product stage on its subject (the photo
 * host's focal-point crop): `x` / `y` are where the bottle sits in the photo
 * (0–1) and `z` zooms in on a small one, so the grid reads as one shoot.
 */
const P = (id: number, x = 0.5, y = 0.5, z = 1) => `${pexels(id, 800)}&h=1067&fit=crop&crop=focalpoint&fp-x=${x}&fp-y=${y}&fp-z=${z}`;
const PHOTOS = {
  heroPoster: pexelsVideoPoster(8447362),
  anatomy: pexels(20419734, 1200),
  saffron: pexels(10487658, 1280),
  aboutPage: pexels(8450207, 1200),
  catWomen: pexels(40618550, 900),
  catMen: pexels(8789603, 900),
  catOud: pexels(11435366, 900),
  catHome: pexels(7795826, 900),
  catGifts: pexels(36482359, 900),
};

/** Shaza's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("عطور وزيوت عود وبخور", "Perfumes, oud oils and incense"),
    L("تفاصيل وأحجام واضحة لكل عطر", "Clear details and sizes for every scent"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("زجاجة عطر بغطاء كريستالي بجانب مزهرية على جدار أحمر", "A crystal-capped perfume bottle beside a vase of flowers against a red wall"),
    eyebrow: L("مجموعة الليل", "The After Dark collection"),
    title: L("عطور وعود وعنبر", "Perfumes, oud and amber"),
    line: L("عطور بتركيزات مختلفة، من العود إلى العنبر والورد.", "Fragrances in different concentrations, from oud to amber and rose."),
    cta: L("تسوّق العطور", "Shop fragrances"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: { title: L("الأكثر مبيعًا", "Best sellers"), line: L("العطور الأكثر طلبًا في المتجر.", "The most ordered fragrances in the shop.") },
  },
  // The anatomy's photo and its alt (the kit's story photo).
  story: {
    alt: L("زجاجة عطر زرقاء بغطاء أسود على خلفية رمادية فاتحة", "A blue perfume bottle with a black cap on a pale grey backdrop"),
    eyebrow: L("داخل الزجاجة", "Inside the bottle"),
    title: L("تفاصيل كل جزء في الزجاجة", "Every part of the bottle"),
    text: L("التركيز والحجم والمكونات مكتوبة في صفحة كل عطر.", "Each fragrance page lists its concentration, size and notes."),
    cta: L("اعرف المزيد", "Learn more"),
  },
  // The bottle in parts: a title and three points.
  features: {
    eyebrow: L("داخل الزجاجة", "Inside the bottle"),
    title: L("تفاصيل كل جزء في الزجاجة", "Every part of the bottle"),
    items: [
      { title: L("الغطاء والبخّاخ", "Cap & atomiser"), line: L("غطاء محكم الإغلاق، وتحته بخّاخ يوزّع رذاذًا خفيفًا.", "A tight cap over a fine-mist atomiser.") },
      { title: L("العطر", "The fragrance"), line: L("التركيز والحجم والمكونات مكتوبة في صفحة كل عطر.", "Each fragrance page lists its concentration, size and notes.") },
      { title: L("القاعدة الزجاجية", "The glass base"), line: L("زجاج سميك بقاعدة ثقيلة تُبقي الزجاجة ثابتة.", "Thick glass on a heavy base keeps the bottle steady.") },
    ],
  },
  // The ingredients on the oxblood band.
  banner: {
    alt: L("خيوط زعفران حمراء في ملعقة خشبية", "Red saffron threads in a wooden spoon"),
    eyebrow: L("المكوّنات", "The ingredients"),
    title: L("زعفران وورد وعود", "Saffron, rose and oud"),
    line: L("مكونات كل عطر مكتوبة في صفحته، من الزعفران إلى الورد ودهن العود.", "Each fragrance lists its notes, from saffron to rose and oud oil."),
    cta: L("اعرف حكايتنا", "Our story"),
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("التركيز والحجم والمكونات لكل عطر", "Concentration, size and notes for every scent") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("عطور وزيوت وبخور ومعطّرات للمنزل", "Perfumes, oils, incense and home scents") },
    { title: L("أحجام مختلفة", "Many sizes"), line: L("من العيّنات الصغيرة إلى الزجاجات الكبيرة", "From small samples to large bottles") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن منتج أو طلب", "With any question about a product or order") },
  ],
  promises: { title: L("تسوّق بسهولة", "Easy shopping") },
  newsletter: {
    title: L("اشترك ليصلك جديد المتجر", "Subscribe for what is new"),
    line: L("نرسل لك أحدث العطور على بريدك الإلكتروني.", "We send you the newest fragrances by email."),
  },
  footer: { line: L("عطور بتركيزات وأحجام مختلفة.", "Fragrances in many concentrations and sizes.") },
  about: {
    line: L("عطور وزيوت عود وبخور بأحجام مختلفة.", "Perfumes, oud oils and incense in many sizes."),
    alt: L("طاولة بزجاجات عنبرية ومكونات طبيعية", "A table with amber bottles and natural ingredients"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("عطور لكل مناسبة", "Fragrances for every occasion"),
    text: L(
      "نجمع عطورًا وزيوتًا وبخورًا بتركيزات وأحجام مختلفة، مع وصف واضح لمكونات كل منتج.\nتصفّح الأقسام واختر العطر الذي يناسبك.",
      "We gather perfumes, oils and incense in different concentrations and sizes, with clear notes for each.\nBrowse the categories and pick the scent you like.",
    ),
    more: L("تصفّح الأقسام واختر العطر الذي يناسبك.", "Browse the categories and pick the scent you like."),
    cta: L("تسوّق الأكثر مبيعًا", "Shop best sellers"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن عطر أو منتج أو طلب.", "Ask about a scent, a product or an order."),
    heading: L("اسأل عن عطر أو منتج", "Ask about a scent or product"),
  },
  faq: {
    line: L("العطور والطلبات والتوصيل.", "Fragrances, orders and delivery."),
    question: L("أين أجد تركيز العطر وحجمه؟", "Where can I find a scent's concentration and size?"),
    answer: L("التركيز والحجم والمكونات مكتوبة في صفحة كل عطر.", "Each fragrance page lists its concentration, size and notes."),
    items: [
      { question: L("أين أجد تركيز العطر وحجمه؟", "Where can I find a scent's concentration and size?"), answer: L("التركيز والحجم والمكونات مكتوبة في صفحة كل عطر.", "Each fragrance page lists its concentration, size and notes.") },
      { question: L("ما الفرق بين العطر ودهن العود؟", "What is the difference between a perfume and an oud oil?"), answer: L("العطر بخّاخ، ودهن العود زيت مركّز يوضع بكمية صغيرة. التفاصيل في صفحة كل منتج.", "A perfume is a spray; an oud oil is a concentrated oil used in small amounts. Each product page has the details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster },
    story: PHOTOS.anatomy,
    banner: PHOTOS.saffron,
    about: PHOTOS.aboutPage,
  },
};

const catalogue = demoStore({
  name: L("شذا", "Shaza"),
  description: L("عطور وزيوت عود وبخور بأحجام مختلفة.", "Perfumes, oud oils and incense in many sizes."),
  categories: [
    ["womens-perfumes", "عطور نسائية", "Women", PHOTOS.catWomen],
    ["mens-perfumes", "عطور رجالية", "Men", PHOTOS.catMen],
    ["oud-attars", "العود والزيوت", "Oud & oils", PHOTOS.catOud],
    ["home-fragrance", "المنزل والبخور", "Home & incense", PHOTOS.catHome],
    ["gift-sets", "الهدايا والأحجام الصغيرة", "Gifts & minis", PHOTOS.catGifts],
  ],
  // Newest first in the order written.
  products: [
    // Oud & oils
    ["ornate-glass-attar", "oud-attars", "قارورة عطر زجاجية مزخرفة ١٢ مل", "Ornate Glass Attar Bottle 12ml", P(36389336), 2650, { isFeatured: true, sold90: 128 }],
    ["dropper-oud-oil", "oud-attars", "دهن عود بالقطّارة ١٠ مل", "Dropper Oud Oil 10ml", P(8054398), 2400, { sold90: 96 }],
    ["blue-glass-attar", "oud-attars", "قارورة عطر زجاجية زرقاء ٦ مل", "Blue Glass Attar Bottle 6ml", P(36389333), 1450, { sold90: 41 }],
    ["amber-oud-oil", "oud-attars", "دهن عود كهرمان ٣٠ مل", "Amber Oud Oil 30ml", P(8054396), 2950, { compareAtPrice: 3300, sold90: 38 }],
    ["amber-oil-5ml", "oud-attars", "زيت عنبر ٥ مل", "Amber Oil 5ml", P(6915311, 0.5, 0.5, 1.4), 1250, { sold90: 29 }],
    ["vintage-amber-bottle", "oud-attars", "زجاجة العنبر العتيقة ٥٠ مل", "Vintage Amber Bottle 50ml", P(5978582), 1850, { sold90: 33 }],
    // Women
    ["rouge-sensation-edp", "womens-perfumes", "عطر أحمر ٥٠ مل", "Rouge EDP 50ml", P(32630384), 2150, { isFeatured: true, sold90: 142 }],
    ["pearl-clear-edp", "womens-perfumes", "لؤلؤ شفاف ١٠٠ مل", "Pearl Clear EDP 100ml", P(15574229, 0.62, 0.5, 1), 1750, { sold90: 104 }],
    ["dried-rose-edp", "womens-perfumes", "ورد مجفف ٧٥ مل", "Dried Rose EDP 75ml", P(1190829, 0.3, 0.5, 1), 2250, { sold90: 88 }],
    ["rose-duo-mist-set", "womens-perfumes", "طقم رذاذين بالورد", "Rose Duo Mist Set", P(36437999, 0.42, 0.5, 1), 1450, { sold90: 76 }],
    ["seashell-star-edp", "womens-perfumes", "نجمة الصدف ٣٠ مل", "Seashell Star EDP 30ml", P(16266295, 0.5, 0.6, 1.5), 1250, { sold90: 52 }],
    ["rose-petal-edp", "womens-perfumes", "بتلات الورد ٥٠ مل", "Rose Petal EDP 50ml", P(32645088, 0.5, 0.6, 1.4), 1850, { sold90: 27, inStock: false }],
    // Men
    ["mahogany-amber-edp", "mens-perfumes", "عنبر الماهوجني ١٠٠ مل", "Mahogany Amber EDP 100ml", P(4735929, 0.5, 0.6, 1.3), 2150, { isFeatured: true, sold90: 117 }],
    ["black-oud-edt", "mens-perfumes", "عود أسود ٥٠ مل", "Black Oud EDT 50ml", P(6800931, 0.5, 0.62, 2.6), 1650, { sold90: 44 }],
    ["desert-night-edt", "mens-perfumes", "ليل الصحراء ٥٠ مل", "Desert Night EDT 50ml", P(6801173, 0.72, 0.55, 2.3), 1650, { sold90: 36 }],
    ["mens-body-mist", "mens-perfumes", "رذاذ معطّر رجالي ١٠٠ مل", "Men’s Scent Mist 100ml", P(6801177, 0.35, 0.5, 2.2), 990, { sold90: 31 }],
    ["frost-cork-edt", "mens-perfumes", "عطر الفلّين ١٠٠ مل", "Frost Cork EDT 100ml", P(8776570, 0.52, 0.6, 2.2), 1450, { sold90: 22 }],
    // Home scents & incense
    ["amber-bottle-diffuser", "home-fragrance", "معطّر الزجاجة العنبري ٢٠٠ مل", "Amber Bottle Diffuser 200ml", P(8313229), 790, { sold90: 81 }],
    ["clear-glass-diffuser", "home-fragrance", "معطّر الزجاج الشفاف", "Clear Glass Diffuser", P(18987029), 890, { sold90: 47 }],
    ["room-spray-150ml", "home-fragrance", "معطّر غرف ١٥٠ مل", "Room Spray 150ml", P(15766704), 520, { sold90: 43 }],
    ["grey-pillar-candle", "home-fragrance", "شمعة رمادية", "Grey Pillar Candle", P(6800787, 0.5, 0.6, 1.4), 390, { sold90: 34 }],
    ["white-candle-marble", "home-fragrance", "شمعة بيضاء على رخام", "White Candle on Marble", P(7815528, 0.5, 0.65, 1.4), 450, { sold90: 39 }],
    ["marble-incense-dish", "home-fragrance", "طبق بخور رخام", "Marble Incense Dish", P(17840019), 690, { sold90: 49 }],
    ["palo-santo-dish", "home-fragrance", "طبق بالو سانتو سيراميك", "Ceramic Palo Santo Dish", P(5706231, 0.7, 0.55, 1.3), 590, { sold90: 19 }],
    ["cat-incense-holder", "home-fragrance", "حامل بخور القطة", "Cat Incense Holder", P(15580445), 450, { sold90: 26 }],
    // Gifts & minis
    ["black-gift-box-set", "gift-sets", "طقم علب الهدايا السوداء", "Black Gift Box Set", P(4271698, 0.58, 0.5, 1), 3250, { sold90: 28 }],
    ["black-gift-box-tower", "gift-sets", "برج علب الهدايا السوداء", "Black Gift Box Tower", P(4271695), 2950, { sold90: 24 }],
    ["black-box-collection", "gift-sets", "مجموعة العلب السوداء", "Black Box Collection", P(4271699), 2450, { sold90: 18 }],
    ["large-black-gift-box", "gift-sets", "علبة هدية سوداء كبيرة", "Large Black Gift Box", P(4271697), 3950, { sold90: 16 }],
    ["four-roll-ons-set", "gift-sets", "طقم ٤ رول أون", "Four Roll-ons Set", P(6707556), 990, { sold90: 58 }],
    ["five-amber-roll-ons", "gift-sets", "طقم ٥ رول أون عنبري", "Five Amber Roll-ons", P(6693894), 1250, { sold90: 32 }],
    ["dried-flower-cork-vial", "gift-sets", "قارورة فلّين بزهور مجففة", "Dried Flower Cork Vial", P(8090382), 450, { sold90: 21 }],
    ["glass-sample-vial", "gift-sets", "عيّنة زجاجية ٣ مل", "Glass Sample Vial 3ml", P(5922087, 0.47, 0.78, 3), 190, { sold90: 37 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
