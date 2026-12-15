/**
 * Bombi's demo store and its own content (`beauty-bold` with no niche pack).
 *
 * The catalog is the tree look's (v3), unchanged but for its ratings: a
 * template shows no invented figures, so every `rating` is null (as Pure's).
 * `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, checked by eye on a contact sheet for the tree look
 * (2026-10-28): product flat lays and still lifes on colour, no people, no
 * hands, no brand labels, none used twice. No new photo. Hero 7712475 (brushes,
 * blush and sponges on lilac), the collage's frames 7712467 and 7512746 (the
 * carousel's other slides), the story's dark flat lay 8558431, about 8558547.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no services, results or
 * medical claims. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  slideLilac: pexels(7712475, 1920),
  slideSponges: pexels(7712467, 1920),
  slideBrushes: pexels(7512746, 1920),
  darkFlatLay: pexels(8558431, 1200),
  aboutPage: pexels(8558547, 1200),
  catSerums: pexels(6694179, 1200),
  catMoisturizers: pexels(4841492, 1200),
  catMakeup: pexels(7256147, 1200),
  catHair: pexels(8468177, 1200),
  catCleansers: pexels(8015698, 1200),
  catBody: pexels(1298624, 1200),
  catTools: pexels(6963155, 1200),
};

/** Bombi's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("تفاصيل ومكونات واضحة لكل منتج", "Clear details and ingredients for every product"),
    L("تشكيلة للمكياج والعناية", "Makeup and care in one place"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("فرش وأحمر خدود وإسفنجات على خلفية بنفسجية فاتحة", "Brushes, blush and sponges on lilac"),
    eyebrow: L("وصل حديثًا", "Just landed"),
    title: L("ألوان مكياج جريئة", "Bold makeup colours"),
    line: L("أحمر شفاه وأحمر خدود وظلال بدرجات جريئة.", "Lipsticks, blush and shadows in bold shades."),
    // The button goes to the newest products (home.ts).
    cta: L("تسوّق الجديد", "Shop new in"),
    // The moving words line.
    badges: [L("أحمر شفاه", "Lipstick"), L("أحمر خدود", "Blush"), L("ظلال العيون", "Eyeshadow")],
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: { title: L("الأكثر مبيعًا", "Best sellers"), line: L("أكثر المنتجات طلبًا في المتجر.", "The most ordered products in the shop.") },
  },
  // The promise list on the pink band: three points (`features.items.0..2.title`) beside a dark flat lay.
  story: {
    alt: L("فرش وماسكارا وأحمر خدود على رخام أسود ووردي", "Brushes, a mascara wand and blush on black and pink marble"),
    eyebrow: L("مع كل منتج", "With every product"),
    title: L("تفاصيل واضحة لكل منتج", "Clear details for every product"),
    text: L("في صفحة كل منتج صوره ودرجاته وطريقة استخدامه.", "Every product page shows its photos, shades and how to use it."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  features: {
    items: [
      { title: L("صور ومواصفات لكل منتج", "Photos and specs for every product") },
      { title: L("تفاصيل ودرجات واضحة", "Clear details and shades") },
      { title: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
  },
  slides: [
    { alt: L("إسفنجات مكياج ملونة ولوحة ظلال", "Colourful makeup sponges and an eyeshadow palette"), title: L("درجات متعددة", "Many shades") },
    { alt: L("فرش مكياج ذهبية وفضية على خلفية فوشيا", "Gold and silver makeup brushes on fuchsia"), title: L("فرش لكل استخدام", "A brush for every use") },
  ],
  newsletter: {
    title: L("الدرجات الجديدة في بريدك", "New shades in your inbox"),
    line: L("رسالة عن أحدث الدرجات والمنتجات في المتجر.", "A letter about the newest shades and products in the shop."),
    note: L("يمكنك إلغاء الاشتراك في أي وقت.", "Unsubscribe any time."),
  },
  footer: { line: L("مكياج ومنتجات عناية بألوان جريئة.", "Bold-colour makeup and care products.") },
  about: {
    line: L("مكياج ومنتجات عناية بألوان جريئة.", "Bold-colour makeup and care products."),
    alt: L("رموش صناعية وفرش وأدوات على خلفية وردية", "Lashes, brushes and tools on pink"),
    eyebrow: L("من نحن", "About us"),
    title: L("مكياج بألوان جريئة", "Makeup in bold colours"),
    text: L(
      "نختار أحمر الشفاه والظلال وأحمر الخدود بدرجات جريئة، ونعرض تفاصيل كل منتج بوضوح.\nوفي كل صفحة منتج الدرجات المتاحة وطريقة الاستخدام.",
      "We choose lipsticks, shadows and blush in bold shades, and show every product's details clearly.\nEvery product page shows the available shades and how to use it.",
    ),
    more: L("وفي كل صفحة منتج الدرجات المتاحة وطريقة الاستخدام.", "Every product page shows the available shades and how to use it."),
    cta: L("تسوّق الأكثر مبيعًا", "Shop best sellers"),
  },
  contact: {
    title: L("هل تحتاج مساعدة في اختيار الدرجة؟", "Not sure about a shade?"),
    line: L("تواصل معنا لأي سؤال عن منتج أو درجة.", "Contact us with any question about a product or a shade."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("الدرجات والمكونات والطلبات.", "Shades, ingredients and orders."),
    question: L("كيف أختار الدرجة المناسبة؟", "How do I choose the right shade?"),
    answer: L("ستجد صور الدرجات ووصفها في صفحة كل منتج.", "Each product page shows its shades and description."),
    items: [
      { question: L("كيف أختار الدرجة المناسبة؟", "How do I choose the right shade?"), answer: L("ستجد صور الدرجات ووصفها في صفحة كل منتج، ويمكنك التواصل معنا لأي سؤال.", "Each product page shows its shades and description, and you can contact us with any question.") },
      { question: L("أين أجد مكونات المنتج؟", "Where do I find a product's ingredients?"), answer: L("المكونات مكتوبة في صفحة كل منتج.", "Every product page lists its ingredients.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.slideLilac, tall: PHOTOS.slideLilac },
    slides: [PHOTOS.slideSponges, PHOTOS.slideBrushes],
    story: PHOTOS.darkFlatLay,
    about: PHOTOS.aboutPage,
  },
};

const catalogue = demoStore({
  name: L("بمبي", "Bombi"),
  description: L("مكياج ومنتجات عناية بألوان جريئة.", "Bold-colour makeup and care products."),
  categories: [
    ["serums", "السيرومات والزيوت", "Serums and oils", PHOTOS.catSerums],
    ["moisturizers", "الكريمات", "Creams", PHOTOS.catMoisturizers],
    ["makeup", "المكياج", "Makeup", PHOTOS.catMakeup],
    ["hair-care", "العناية بالشعر", "Hair care", PHOTOS.catHair],
    ["cleansers", "الغسول", "Cleansers", PHOTOS.catCleansers],
    ["body-care", "العناية بالجسم", "Body care", PHOTOS.catBody],
    ["tools", "الأدوات", "Tools", PHOTOS.catTools],
  ],
  products: [
    // Serums and oils
    ["vitamin-c-serum-duo", "serums", "ثنائي سيروم فيتامين سي", "Vitamin C Serum Duo", P(8102129), 1150, { isFeatured: true, sold90: 141 }],
    ["gold-cap-glow-serum", "serums", "سيروم بغطاء ذهبي", "Gold Cap Serum", P(12449960), 1290, { compareAtPrice: 1490, sold90: 58 }],
    ["midnight-face-oil", "serums", "زيت ليلي للوجه", "Midnight Face Oil", P(18708753), 760, { sold90: 34 }],
    ["night-repair-serum", "serums", "سيروم ليلي", "Night Serum", P(8102021), 890, { sold90: 76 }],
    ["rose-petal-face-oil", "serums", "زيت للوجه بأوراق الورد", "Rose Petal Face Oil", P(4041231), 690, { sold90: 47 }],
    ["herbal-face-oil", "serums", "زيت للوجه بالأعشاب", "Herbal Face Oil", P(6694183), 540, { sold90: 22 }],
    ["amber-booster-drops", "serums", "قطرات عنبرية للوجه", "Amber Face Drops", P(6693978), 590, { sold90: 19 }],
    ["roll-on-eye-serum", "serums", "سيروم للعين رول أون", "Roll-On Eye Serum", P(6693878), 420, { sold90: 63 }],
    // Creams
    ["rain-pump-lotion", "moisturizers", "لوشن ترطيب بمضخة", "Hydra Pump Lotion", P(7814719), 520, { sold90: 44 }],
    ["pump-lotion-cream-duo", "moisturizers", "ثنائي لوشن وكريم", "Lotion and Cream Duo", P(27544682), 790, { isFeatured: true, sold90: 72 }],
    ["ruby-night-cream", "moisturizers", "كريم روبي الليلي", "Ruby Night Cream", P(17856248), 650, { sold90: 39 }],
    ["gold-cap-luxe-cream", "moisturizers", "كريم بغطاء ذهبي", "Gold Cap Cream", P(34544440), 1190, { sold90: 26 }],
    ["mini-hand-cream-duo", "moisturizers", "ثنائي كريم يدين صغير", "Mini Hand Cream Duo", P(7256065), 280, { sold90: 88 }],
    ["blush-moisturizer-tube", "moisturizers", "مرطب وردي في أنبوب", "Pink Moisturizer Tube", P(27544683), 390, { compareAtPrice: 450, sold90: 51 }],
    ["honey-balm-jar", "moisturizers", "بلسم العسل", "Honey Balm", P(8015480), 340, { sold90: 29 }],
    ["olive-hand-cream", "moisturizers", "كريم يدين بالزيتون", "Olive Hand Cream", P(7005933), 260, { sold90: 17 }],
    // Makeup
    ["nude-lip-gloss", "makeup", "ملمع شفاه بلون طبيعي", "Nude Lip Gloss", P(17806623), 240, { isFeatured: true, sold90: 156 }],
    ["lipstick-shade-scatter", "makeup", "مجموعة روج ميني", "Mini Lipstick Set", P(7256139), 690, { sold90: 61 }],
    ["hot-pink-lipstick", "makeup", "أحمر شفاه وردي فاقع", "Hot Pink Lipstick", P(7810567), 260, { sold90: 38 }],
    ["pearl-powder-brush", "makeup", "بودرة لؤلؤ مع فرشة", "Pearl Powder with Brush", P(7256134), 390, { sold90: 73 }],
    ["glitter-brush-set", "makeup", "طقم فرش لامعة", "Glitter Brush Set", P(12449962), 450, { sold90: 49 }],
    ["electric-blue-mascara", "makeup", "ماسكارا زرقاء", "Electric Blue Mascara", P(3373731), 310, { sold90: 27, inStock: false }],
    ["shimmer-eyeshadow-grid", "makeup", "ظلال لامعة ٩ درجات", "Shimmer Eyeshadow Nine", P(7256131), 480, { sold90: 44 }],
    ["peach-liquid-liner", "makeup", "آيلاينر سائل بلون الخوخ", "Peach Liquid Liner", P(16695682), 290, { compareAtPrice: 340, sold90: 52 }],
    // Hair
    ["gold-shine-shampoo", "hair-care", "شامبو بغطاء ذهبي", "Gold Cap Shampoo", P(13006784), 320, { sold90: 41 }],
    ["shampoo-conditioner-trio", "hair-care", "ثلاثي شامبو وبلسم", "Shampoo and Conditioner Trio", P(4176618), 690, { isFeatured: true, sold90: 57 }],
    ["heat-protect-mist", "hair-care", "بخاخ للشعر قبل التصفيف", "Pre-Styling Hair Mist", P(8166452), 290, { sold90: 46 }],
    ["pastel-hair-minis", "hair-care", "عبوات صغيرة للشعر بألوان هادئة", "Pastel Hair Minis", P(6690245), 360, { sold90: 23 }],
    ["comb-oil-gift-set", "hair-care", "طقم مشط وزيت شعر", "Comb and Hair Oil Set", P(8468166), 450, { sold90: 31 }],
    ["pick-comb", "hair-care", "مشط أفرو أزرق", "Blue Pick Comb", P(7123549), 120, { sold90: 19 }],
    ["hair-colour-brush-kit", "hair-care", "طقم فرش صبغة", "Hair Colour Brush Kit", P(8468178), 220, { sold90: 14 }],
    ["wooden-bristle-brush", "hair-care", "طقم فرشة خشب ومقص", "Bristle Brush and Scissors Set", P(11357067), 290, { sold90: 12 }],
    // Cleansers
    ["pastel-cleanser-set", "cleansers", "طقم غسول باستيل", "Pastel Cleanser Set", P(7321507), 690, { sold90: 39 }],
    ["gentle-pump-cleanser", "cleansers", "غسول بمضخة", "Pump Cleanser", P(8074069), 350, { sold90: 33 }],
    ["honey-cleansing-balm", "cleansers", "بلسم تنظيف بالعسل", "Honey Cleansing Balm", P(10650934), 420, { sold90: 28 }],
    ["pastel-gel-cleansers", "cleansers", "غسول جل باستيل", "Pastel Gel Cleansers", P(8533223), 560, { sold90: 16 }],
    // Body
    ["lemon-soap-cubes", "body-care", "صابون الليمون مكعبات", "Lemon Soap Cubes", P(7814808), 180, { sold90: 24 }],
    ["rose-soap-brush-stack", "body-care", "صابون الورد مع فرشة", "Rose Soap with Brush", P(9475428), 260, { sold90: 18 }],
    ["ocean-swirl-soap", "body-care", "صابون بتموجات زرقاء", "Ocean Swirl Soap", P(14017562), 150, { sold90: 21 }],
    ["matcha-swirl-soap", "body-care", "صابون ماتشا بتموجات", "Matcha Swirl Soap", P(14017553), 150, { sold90: 15 }],
    // Tools
    ["rose-quartz-roller", "tools", "رولر وجوا شا كوارتز", "Rose Quartz Roller and Gua Sha", P(6663677), 590, { sold90: 26 }],
    ["self-care-roller-kit", "tools", "طقم رولر للعناية", "Care Roller Kit", P(8903614), 790, { sold90: 13 }],
    ["dark-jade-roller", "tools", "طقم رولر يشم غامق", "Dark Jade Roller Set", P(11595256), 650, { sold90: 11 }],
  ],
});

/** No ratings: a template shows no invented figures (as Pure's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
