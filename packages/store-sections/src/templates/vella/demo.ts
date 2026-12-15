/**
 * Vella's demo store and its own content (`vella` with no niche pack).
 *
 * The catalog is the tree look's, unchanged: four categories, 22 garments
 * on hangers, rails and flat lays (Pexels, checked by eye 2026-10-30), no
 * people or hands, no readable brand lettering. The hero is the poster of
 * video 8844337 (a rail of patterned winter pieces); the video itself is not
 * drawn, since a kit setting can bind only photos. Banner 9594682, story and
 * about 14641427, tiles 17076381, 7417471, 31961166, 3927384.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no services promised.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  hero: pexelsVideoPoster(8844337),
  banner: pexels(9594682, 2000),
  story: pexels(14641427, 1200),
  catHoodies: pexels(17076381, 1000),
  catDresses: pexels(7417471, 1000),
  catSweatpants: pexels(31961166, 1000),
  catSports: pexels(3927384, 1000),
};

/** Vella's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("تفاصيل ومقاسات واضحة لكل قطعة", "Clear details and sizes for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    L("قطع جديدة كل موسم", "New pieces every season"),
  ],
  footer: { line: L("أزياء نسائية عصرية بخامات مريحة.", "Contemporary women's fashion in comfortable fabrics.") },
  hero: {
    alt: L("علّاقة ملابس عليها قطع شتوية منقوشة", "A rail of patterned winter pieces"),
    eyebrow: L("مجموعة الشتاء", "Winter collection"),
    title: L("أزياء نسائية للشتاء", "Women's winter fashion"),
    line: L("هوديز وفساتين وبناطيل قطنية مختارة بعناية.", "Hoodies, dresses and cotton trousers, chosen with care."),
    cta: L("تسوّق الآن", "Shop now"),
    badges: [L("هوديز", "Hoodies"), L("فساتين", "Dresses"), L("ملابس رياضية", "Sportswear")],
  },
  categories: { title: L("المجموعات", "Collections") },
  products: {
    primary: { title: L("وصل حديثًا", "New in"), line: L("أحدث القطع في المتجر.", "The latest pieces in store.") },
  },
  banner: {
    alt: L("علّاقة صغيرة عليها ثلاث قطع أمام جدار رمادي فاتح", "A small rail with three pieces on a pale grey wall"),
    eyebrow: L("وصل حديثًا", "New in"),
    title: L("أحدث القطع في المتجر", "The latest pieces in store"),
    line: L("فساتين وبلوزات وهوديز بخامات مريحة.", "Dresses, blouses and hoodies in comfortable fabrics."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  story: {
    alt: L("قطع تريكو بلون كريمي وبيج في إضاءة هادئة", "Cream and taupe knits in soft light"),
    eyebrow: L("الخامات", "Fabrics"),
    title: L("قطن وتريكو بقصّات مريحة", "Cotton and knits in easy cuts"),
    text: L("نختار كل قطعة لتجمع بين التصميم الحديث والخامة المريحة، والخامة والمقاس في صفحة كل منتج.", "Every piece pairs a modern design with a comfortable fabric; each product page lists the fabric and sizes."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  newsletter: {
    title: L("اشترك في نشرتنا", "Subscribe to our newsletter"),
    line: L("جديد القطع في بريدك.", "New arrivals in your inbox."),
  },
  about: {
    line: L("أزياء نسائية عصرية مختارة بعناية.", "Contemporary women's fashion, chosen with care."),
    alt: L("قطع تريكو بلون كريمي وبيج في إضاءة هادئة", "Cream and taupe knits in soft light"),
    title: L("أزياء عصرية مختارة بعناية", "Modern fashion, chosen with care"),
    text: L(
      "نقدّم أزياء نسائية عصرية، ونختار كل قطعة بعناية لتجمع بين التصميم الحديث والخامة المريحة.\nوفي كل صفحة منتج تفاصيل المقاسات والخامات بوضوح.",
      "We offer contemporary women's fashion and choose every piece to pair a modern design with a comfortable fabric.\nEvery product page shows sizes and fabrics clearly.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("هل تحتاج مساعدة في المقاس؟ اسألنا.", "Need help with sizing? Ask us."),
  },
  faq: {
    line: L("المقاسات والخامات والطلبات.", "Sizes, fabrics and orders."),
    items: [
      {
        question: L("كيف أعرف مقاسي؟", "How do I find my size?"),
        answer: L("جدول المقاسات موجود في كل صفحة منتج. وإذا كان مقاسك بين مقاسين، فاختر الأكبر.", "A size guide is on every product page. If you are between sizes, size up."),
      },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's fabric?"), answer: L("خامة كل قطعة مذكورة في صفحتها.", "Each piece's page lists its fabric.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.hero, tall: PHOTOS.hero }, banner: PHOTOS.banner, story: PHOTOS.story },
};

export const DEMO = demoStore({
  name: L("فيلا", "Vella"),
  description: L("أزياء نسائية عصرية مختارة بعناية.", "Contemporary women's fashion, chosen with care."),
  categories: [
    ["hoodies", "هوديز", "Hoodies", PHOTOS.catHoodies],
    ["blouses-dresses", "بلوزات وفساتين", "Blouses & Dresses", PHOTOS.catDresses],
    ["sweatpants", "بناطيل قطنية مريحة", "Sweatpants", PHOTOS.catSweatpants],
    ["sports-wear", "ملابس رياضية", "Sports Wear", PHOTOS.catSports],
  ],
  products: [
    // Hoodies
    ["rainbow-fleece-hoodie", "hoodies", "هودي فليس ملون", "Rainbow Fleece Hoodie", P(17076381), 1150, { isFeatured: true, rating: 4.8, sold90: 82 }],
    ["colour-block-sweatshirt", "hoodies", "سويت شيرت بألوان متداخلة", "Colour-Block Sweatshirt", P(4192904), 999, { compareAtPrice: 1200, rating: 4.7, sold90: 61 }],
    ["sage-oversized-sweatshirt", "hoodies", "سويت شيرت أخضر بمقاس واسع", "Sage Oversized Sweatshirt", P(9594694), 1050, { rating: 4.6, sold90: 44 }],
    ["colour-block-zip-sweatshirt", "hoodies", "سويت شيرت بسحّاب", "Colour-Block Zip Sweatshirt", P(18904630), 1100, { rating: 4.7, sold90: 38 }],
    ["grey-hoodie-pair", "hoodies", "هودي رمادي", "Grey Hoodie", P(34460035), 1025, { rating: 4.5, sold90: 52 }],
    ["green-chunky-pullover", "hoodies", "بلوفر تريكو أخضر غامق", "Forest Green Chunky Pullover", P(3353621), 1333, { compareAtPrice: 1730, rating: 4.8, sold90: 27 }],
    // Blouses & dresses
    ["pastel-floral-tunic", "blouses-dresses", "فستان تونيك باستيل", "Pastel Floral Tunic Dress", P(19895950), 2766, { rating: 4.7, sold90: 40 }],
    ["midnight-floral-mini", "blouses-dresses", "فستان ميني بورود", "Midnight Floral Mini Dress", P(19895953), 3499, { isFeatured: true, rating: 4.8, sold90: 55 }],
    ["bohemian-print-dress", "blouses-dresses", "فستان بنقوش بوهيمية", "Bohemian Print Dress", P(19895954), 4200, { rating: 4.6, sold90: 31 }],
    ["cream-puff-sleeve-blouse", "blouses-dresses", "بلوزة كريمي بأكمام منفوخة", "Cream Puff-Sleeve Blouse", P(23495731), 1899, { rating: 4.8, sold90: 66 }],
    ["ivory-cropped-blouse", "blouses-dresses", "بلوزة قصيرة عاجية", "Ivory Cropped Blouse", P(5204832), 1450, { rating: 4.5, sold90: 48 }],
    ["white-tiered-midi", "blouses-dresses", "فستان ميدي أبيض", "White Tiered Midi Dress", P(7417471), 5200, { compareAtPrice: 5900, rating: 4.9, sold90: 36 }],
    ["black-floral-slip", "blouses-dresses", "فستان أسود بحمّالات", "Black Floral Slip Dress", P(18984545), 3800, { rating: 4.7, sold90: 29 }],
    ["paisley-print-blouse", "blouses-dresses", "بلوزة بيزلي", "Paisley Print Blouse", P(38194953), 2200, { rating: 4.6, sold90: 24 }],
    // Sweatpants
    ["grey-fleece-joggers", "sweatpants", "جوجر فليس رمادي", "Grey Fleece Joggers", P(31961166), 799, { isFeatured: true, rating: 4.8, sold90: 91 }],
    ["rust-wide-leg-trousers", "sweatpants", "بنطلون واسع صدئي", "Rust Wide-Leg Trousers", P(4458521), 1099, { rating: 4.6, sold90: 43 }],
    ["olive-cargo-trousers", "sweatpants", "بنطلون كارجو زيتي", "Olive Cargo Trousers", P(20094389), 999, { rating: 4.7, sold90: 35 }],
    ["two-tone-lounge-pants", "sweatpants", "بنطلون مريح بلونين", "Two-Tone Lounge Pants", P(6046228), 599, { compareAtPrice: 898, rating: 4.5, sold90: 58 }],
    // Sports wear
    ["mauve-seamless-set", "sports-wear", "طقم رياضي موف بدون خياطة", "Mauve Seamless Sports Set", P(3927384), 1250, { isFeatured: true, rating: 4.8, sold90: 47 }],
    ["mauve-leggings-set", "sports-wear", "طقم موف بليجنز", "Mauve Set with Leggings", P(3927383), 1450, { rating: 4.7, sold90: 33 }],
    ["mauve-training-set", "sports-wear", "طقم تمرين موف", "Mauve Training Set", P(3927388), 1350, { rating: 4.6, sold90: 25 }],
    ["white-ribbed-sports-bra", "sports-wear", "صدرية رياضية بيضاء مضلّعة", "White Ribbed Sports Bra", P(4397836), 450, { rating: 4.5, sold90: 62 }],
  ],
});
