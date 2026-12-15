/**
 * Safa's demo store and its own content (`beauty-luxe` with no niche pack):
 * skin, hair and body care.
 *
 * The catalog is the tree look's (v3) with no ratings (a template shows no
 * invented figures), and a few product names that read as results made plain
 * ("Glow", "Plump", "Firming", "Radiance", "for sensitive skin" are gone).
 * `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye on a contact sheet for the tree look
 * (2026-10-28): white and marble product still lifes only, no people, no
 * hands, no brand labels, none used twice. No new photo. Hero: the poster of
 * video 4214999 (blank white toiletry bottles; the video itself is not drawn,
 * since a kit setting binds only photos). Story 4735904, about 6724353.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: no health, result or medical claims. No React
 * here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  heroPoster: pexelsVideoPoster(4214999),
  spa: pexels(4735904, 1600),
  aboutPage: pexels(6724353, 1200),
  catSerums: pexels(8101148, 1200),
  catMoisturizers: pexels(7670694, 1200),
  catMakeup: pexels(7256120, 1200),
  catHair: pexels(15694719, 1200),
  catCleansers: pexels(8015780, 1200),
  catBody: pexels(16263603, 1200),
  catTools: pexels(6963151, 1200),
  catSets: pexels(7691108, 1200),
};

/** Safa's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("منتجات العناية بالبشرة والشعر", "Skin and hair care products"),
    L("تفاصيل واضحة لكل منتج", "Clear details for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("زجاجات عناية بيضاء على سطح أبيض", "White skincare bottles on a white surface"),
    eyebrow: L("روتين العناية", "The care ritual"),
    title: L("سيرومات وكريمات وغسول", "Serums, creams and cleansers"),
    line: L("مكونات واضحة مكتوبة على كل عبوة.", "Clear ingredients on every pack."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("كل خطوة في روتينك", "Every step of your ritual"), eyebrow: L("الفهرس", "The index") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("المنتجات الأكثر طلبًا في المتجر.", "The most ordered products in the shop.") },
  },
  story: {
    alt: L("زجاجة كريم وعلبة على رخام أبيض", "A cream bottle and jar on white marble"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("مكونات واضحة لكل منتج", "Clear ingredients for every product"),
    text: L(
      "نختار منتجات العناية بالبشرة والشعر بعناية، ونعرض مكونات كل منتج وطريقة استخدامه بوضوح.",
      "We choose skin and hair care with care, and show each product's ingredients and use clearly.",
    ),
    cta: L("تعرّف علينا", "About us"),
  },
  trust: [
    { title: L("مكونات واضحة", "Clear ingredients"), line: L("مكتوبة على كل عبوة وفي صفحة كل منتج", "On every pack and every product page") },
    { title: L("طريقة الاستخدام", "How to use it"), line: L("مكتوبة في صفحة كل منتج", "On every product page") },
    { title: L("تشكيلة لكل خطوة", "A range for every step"), line: L("سيرومات وكريمات وغسول وأدوات", "Serums, creams, cleansers and tools") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    eyebrow: L("النشرة", "The letter"),
    title: L("ما نوع بشرتك؟", "What is your skin type?"),
    line: L("اختر نوع بشرتك ليصلك جديد المنتجات المناسبة له.", "Pick your skin type to get new products that suit it."),
    interests: [L("بشرة جافة", "Dry skin"), L("بشرة دهنية", "Oily skin"), L("وصل حديثًا", "New in"), L("روتين ونصائح", "Routines and tips")],
  },
  footer: { line: L("منتجات العناية بالبشرة والشعر والجسم.", "Skin, hair and body care.") },
  about: {
    line: L("منتجات العناية بالبشرة والشعر والجسم.", "Skin, hair and body care products."),
    alt: L("برطمانات كريم وناشر عطر على رخام أبيض", "Cream jars and a reed diffuser on white marble"),
    eyebrow: L("منتجاتنا", "Our products"),
    title: L("مكونات واضحة على كل عبوة", "Clear ingredients on every pack"),
    text: L(
      "نعرض المكونات وطريقة الاستخدام ونوع البشرة المناسب لكل منتج.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We list the ingredients, how to use it and the right skin type for every product.\nContact us with any question about our products.",
    ),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("تسوّق الأكثر طلبًا", "Shop best sellers"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    heading: L("أرسل سؤالك", "Send your question"),
  },
  faq: {
    line: L("المكونات والاستخدام والطلب.", "Ingredients, use and ordering."),
    question: L("هل المنتجات مناسبة للبشرة الحساسة؟", "Are the products suitable for sensitive skin?"),
    answer: L("المكونات مذكورة في وصف كل منتج. لأي سؤال عن حساسية معينة، تواصل معنا.", "Each product lists its ingredients. For a specific allergy, contact us."),
    items: [
      { question: L("هل المنتجات مناسبة للبشرة الحساسة؟", "Are the products suitable for sensitive skin?"), answer: L("المكونات مذكورة في وصف كل منتج. لأي سؤال عن حساسية معينة، تواصل معنا.", "Each product lists its ingredients. For a specific allergy, contact us.") },
      { question: L("كيف أعرف طريقة الاستخدام؟", "How do I know how to use a product?"), answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج.", "Each product page explains how to use it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster }, story: PHOTOS.spa, about: PHOTOS.aboutPage },
};

const catalogue = demoStore({
  name: L("صفا", "Safa"),
  description: L("منتجات العناية بالبشرة والشعر والجسم.", "Skin, hair and body care."),
  categories: [
    ["serums", "السيرومات", "Serums", PHOTOS.catSerums],
    ["moisturizers", "المرطبات", "Moisturizers", PHOTOS.catMoisturizers],
    ["makeup", "المكياج", "Makeup", PHOTOS.catMakeup],
    ["hair-care", "العناية بالشعر", "Hair care", PHOTOS.catHair],
    ["cleansers", "الغسول", "Cleansers", PHOTOS.catCleansers],
    ["body-care", "العناية بالجسم", "Body care", PHOTOS.catBody],
    ["tools", "أدوات العناية", "Tools", PHOTOS.catTools],
    ["sets", "أطقم السفر", "Travel sets", PHOTOS.catSets],
  ],
  products: [
    // Serums
    ["vitamin-c-glow-serum", "serums", "سيروم فيتامين سي", "Vitamin C Serum", P(35899861), 1150, { isFeatured: true, sold90: 132 }],
    ["hydra-plump-serum", "serums", "سيروم هيالورونيك", "Hyaluronic Serum", P(8101529), 890, { sold90: 98 }],
    ["hydrating-essence", "serums", "خلاصة مرطبة", "Hydrating Essence", P(15369086), 890, { compareAtPrice: 1100, sold90: 64 }],
    ["daily-serum-trio", "serums", "ثلاثي السيروم اليومي", "Daily Serum Trio", P(8101511), 2350, { sold90: 41 }],
    ["pure-squalane-drops", "serums", "قطرات سكوالين", "Squalane Drops", P(6914588), 780, { isFeatured: true, sold90: 37 }],
    ["peptide-firming-serum", "serums", "سيروم ببتيد", "Peptide Serum", P(8101673), 1350, { sold90: 29 }],
    ["golden-face-oil", "serums", "زيت الوجه الذهبي", "Golden Face Oil", P(6800936), 980, { sold90: 22 }],
    ["amber-niacinamide-serum", "serums", "سيروم نياسيناميد ١٠٪", "10% Niacinamide Serum", P(30229021), 720, { sold90: 55, inStock: false }],
    // Moisturizers
    ["rose-whipped-cream", "moisturizers", "كريم الورد المخفوق", "Rose Whipped Cream", P(4857800), 620, { isFeatured: true, sold90: 117 }],
    ["soft-cloud-cream", "moisturizers", "كريم السحابة الناعم", "Soft Cloud Cream", P(7691166), 780, { sold90: 73 }],
    ["rich-night-cream", "moisturizers", "كريم ليلي", "Night Cream", P(18350286), 940, { sold90: 51 }],
    ["silk-barrier-cream", "moisturizers", "كريم الحرير", "Silk Cream", P(19644201), 860, { compareAtPrice: 990, sold90: 44 }],
    ["velvet-cream-jar", "moisturizers", "الكريم المخملي", "Velvet Cream", P(18350885), 1050, { sold90: 26 }],
    ["eye-cream-trio", "moisturizers", "ثلاثي كريم العين", "Eye Cream Trio", P(36437998), 1450, { sold90: 19 }],
    ["botanical-day-cream", "moisturizers", "كريم نهاري بالأعشاب", "Botanical Day Cream", P(8490112), 690, { sold90: 31 }],
    ["hydrating-cream-tube", "moisturizers", "كريم مرطب أنبوبة", "Moisturizing Cream Tube", P(8015900), 480, { sold90: 58 }],
    // Makeup
    ["foundation-concealer-duo", "makeup", "ثنائي كريم أساس وكونسيلر", "Foundation and Concealer Duo", P(7256092), 890, { sold90: 66 }],
    ["serum-foundation-sponge", "makeup", "كريم أساس مع إسفنجة", "Foundation with Sponge", P(7256108), 760, { sold90: 49 }],
    ["soft-blush-brush", "makeup", "بلاشر مع فرشة", "Blush with Brush", P(7256086), 520, { compareAtPrice: 590, sold90: 52 }],
    ["radiance-powder", "makeup", "بودرة مضغوطة", "Pressed Powder", P(7256133), 450, { sold90: 38 }],
    ["satin-lipstick-trio", "makeup", "ثلاثي روج ساتان", "Satin Lipstick Trio", P(7256093), 690, { isFeatured: true, sold90: 84 }],
    ["rouge-lipstick-line", "makeup", "مجموعة روج أحمر وفوشيا", "Rouge Lipstick Set", P(7810602), 1180, { sold90: 21 }],
    ["rosewood-satin-lipstick", "makeup", "روج ساتان روزوود", "Rosewood Satin Lipstick", P(15843878), 290, { sold90: 47 }],
    ["classic-red-lipstick", "makeup", "روج أحمر كلاسيك", "Classic Red Lipstick", P(15545362), 290, { sold90: 33 }],
    // Hair care
    ["silk-shampoo", "hair-care", "شامبو الحرير", "Silk Shampoo", P(8054407), 420, { sold90: 61 }],
    ["travel-conditioner-set", "hair-care", "طقم بلسم للسفر", "Travel Conditioner Set", P(8015465), 340, { sold90: 24 }],
    ["travel-shampoo-tube", "hair-care", "شامبو أنبوبة للسفر", "Travel Shampoo Tube", P(8533266), 220, { sold90: 18 }],
    ["leave-in-hair-mist", "hair-care", "بخاخ للشعر دون شطف", "Leave-in Hair Mist", P(8167156), 380, { sold90: 45 }],
    ["scalp-mist-duo", "hair-care", "ثنائي بخاخ فروة الرأس", "Scalp Mist Duo", P(8166777), 560, { sold90: 22 }],
    ["shampoo-conditioner-pumps", "hair-care", "شامبو وبلسم بمضخة", "Shampoo and Conditioner Pumps", P(11753640), 690, { compareAtPrice: 780, sold90: 39 }],
    ["travel-shampoo-bottles", "hair-care", "عبوات شامبو للسفر", "Travel Shampoo Bottles", P(8015461), 260, { sold90: 16 }],
    ["nourishing-hair-wash", "hair-care", "غسول شعر", "Hair Wash", P(8167172), 450, { sold90: 28 }],
    // Cleansers
    ["gel-cleanser", "cleansers", "غسول جل للبشرة", "Gel Cleanser", P(7814939), 390, { sold90: 88 }],
    ["foam-cleanser-pair", "cleansers", "ثنائي غسول رغوي", "Foam Cleanser Pair", P(7303922), 560, { sold90: 54 }],
    ["milk-cleanser-pair", "cleansers", "غسول حليبي للبشرة", "Milk Cleanser", P(8015790), 420, { sold90: 31 }],
    ["cleanser-cream-duo", "cleansers", "ثنائي غسول وكريم", "Cleanser and Cream Duo", P(12024942), 690, { sold90: 19 }],
    // Body care
    ["tulip-white-soap", "body-care", "صابون أبيض بالتوليب", "White Tulip Soap", P(16263605), 160, { sold90: 42 }],
    ["rose-bath-salts", "body-care", "ملح حمّام بالورد", "Rose Bath Salts", P(6724380), 290, { sold90: 25 }],
    ["mineral-soap-bar", "body-care", "صابونة معادن", "Mineral Soap Bar", P(6690844), 140, { sold90: 33 }],
    ["bath-salt-tubes", "body-care", "أنابيب ملح الحمّام", "Bath Salt Tubes", P(6621449), 340, { isFeatured: true, sold90: 17 }],
    // Tools
    ["rose-quartz-roller-set", "tools", "رولر وجوا شا كوارتز وردي", "Rose Quartz Roller and Gua Sha", P(6963143), 650, { sold90: 36 }],
    ["white-jade-gua-sha", "tools", "طقم جوا شا يشم أبيض", "White Jade Gua Sha Set", P(5928037), 590, { sold90: 21 }],
    ["pink-roller-pouch", "tools", "رولر وردي بحقيبة كتان", "Pink Roller with Pouch", P(8015883), 480, { sold90: 14 }],
    ["green-jade-set", "tools", "طقم رولر وجوا شا يشم أخضر", "Green Jade Roller Set", P(22481971), 720, { sold90: 27 }],
    // Travel sets
    ["silicone-travel-trio", "sets", "ثلاثي عبوات سفر سيليكون", "Silicone Travel Trio", P(6690238), 260, { sold90: 34 }],
    ["pump-and-box-set", "sets", "طقم عبوات بمضخة وعلبة", "Pump Bottle and Box Set", P(8015796), 340, { sold90: 12 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
