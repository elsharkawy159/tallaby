/**
 * Streetwear's demo store and its own content (`streetwear` with no niche
 * pack): Hara Supply.
 *
 * The catalog is the tree look's, unchanged: eight categories, thirteen
 * pieces. Photos: Pexels, checked by eye 2026-10-20: hoodies and tees on
 * rails, folded joggers, sneakers, a streetwear shop and graffiti walls; no
 * people, bodies or mannequins, no third-party logos. Hero 11251399 (a
 * graffiti side street), banner 9594667, story and about 4903412 (the shop),
 * the photo wall 36263839, 9594679, 5698856, 30095399, 31995223.
 *
 * The tree look's buyer quotes are gone: a theme holds no invented reviews.
 * `CONTENT` reaches the sections only through `BIND` (home.ts), exactly as a
 * niche pack's does. Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, handle, pexels } from "../library-template";

const PHOTOS = {
  alley: pexels(11251399),
  passage: pexels(36263839, 900),
  pastelHoodies: pexels(9594667),
  sageHoodie: pexels(9594669, 900),
  hoodiePair: pexels(9594679, 900),
  blackHoodieRack: pexels(30095399, 900),
  teeRail: pexels(36025541, 900),
  shirtRack: pexels(5698856, 900),
  printTees: pexels(31995223, 900),
  sweatpants: pexels(31961167, 900),
  sneakers: pexels(7916058, 900),
  messenger: pexels(29464416, 900),
  shop: pexels(4903412),
};

/** Hara Supply's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("قطن ثقيل وطباعة واضحة", "Heavy cotton, clear prints"),
    L("مقاسات واسعة من S حتى XXL", "Boxy fits from S to XXL"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ملابس شارع من القطن الثقيل.", "Heavy cotton street clothes.") },
  hero: {
    eyebrow: L("الإصدار ٠٧", "Drop 07"),
    alt: L("شارع جانبي مليء بالرسوم الجدارية", "A side street covered in graffiti"),
    title: L("ملابس شارع بطباعة جريئة", "Street clothes with bold prints"),
    line: L("هوديز وتيشيرتات من القطن الثقيل بطباعة واضحة.", "Heavy cotton hoodies and tees with bold prints."),
    cta: L("تسوّق الإصدار", "Shop the drop"),
    note: L("متاح الآن", "Live now"),
    // The sticker, three short lines: a word, one big figure (at most 4 characters), a word.
    badges: [L("إصدار", "Drop"), L("٠٧", "07"), L("جديد", "new")],
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: { eyebrow: L("الإصدار ٠٧", "Drop 07"), title: L("كل قطع الإصدار", "Everything in the drop") },
  },
  banner: {
    alt: L("هوديز بألوان هادئة على علّاقة", "Soft-coloured hoodies on a rail"),
    title: L("هوديز", "Hoodies"),
    line: L("قطن مشطوف ٤٥٠ جرام بقصّة واسعة.", "450 gsm brushed cotton, boxy cut."),
    cta: L("تسوّق الهوديز", "Shop hoodies"),
  },
  lookbook: {
    handle: L(handle("@harasupply"), handle("@harasupply")),
    line: L("تابع أحدث صورنا", "Follow our latest photos"),
  },
  newsletter: {
    title: L("اعرف موعد الإصدار القادم", "Hear about the next drop"),
    line: L("رسالة عند نزول قطع جديدة.", "One letter when new pieces land."),
  },
  about: {
    line: L("ملابس شارع من القطن الثقيل بطباعة جريئة.", "Heavy cotton street clothes with bold prints."),
    alt: L("متجر ملابس مليء بالرفوف", "A clothing shop full of rails"),
    title: L("قطن ثقيل وطباعة واضحة", "Heavy cotton, clear prints"),
    text: L(
      "نختار تصميمات مطبوعة على قطن ثقيل، ونعرض المقاس والخامة لكل قطعة.\nتواصل معنا لأي سؤال عن المقاسات.",
      "We pick designs printed on heavy cotton and show the size and fabric of every piece.\nContact us with any question about sizes.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("عن مقاس أو طلب أو منتج.", "About a size, an order or a product."),
  },
  faq: {
    line: L("المقاسات والطلبات والتوصيل.", "Sizes, orders and delivery."),
    items: [
      {
        question: L("كيف أختار مقاسي؟", "How do I choose my size?"),
        answer: L("جدول المقاسات في صفحة كل منتج. والقصّات واسعة، فاختر مقاسًا أصغر إذا أردت قصة عادية.", "The size chart is on every product page. Cuts run big, so size down for a regular fit."),
      },
      { question: L("هل تبقى الطباعة بعد الغسيل؟", "Does the print last in the wash?"), answer: L("اغسل القطعة مقلوبة بماء بارد، وتجد طريقة العناية في صفحة كل منتج.", "Wash it inside out in cold water; each product page lists its care.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.alley },
    banner: PHOTOS.pastelHoodies,
    story: PHOTOS.shop,
    lookbook: [PHOTOS.passage, PHOTOS.hoodiePair, PHOTOS.shirtRack, PHOTOS.blackHoodieRack, PHOTOS.printTees],
  },
};

export const DEMO = demoStore({
  name: L("حارة سبلاي", "Hara Supply"),
  description: L("قطن ثقيل وطباعة جريئة.", "Heavy cotton, loud prints."),
  categories: [
    ["hoodies", "هوديز", "Hoodies", PHOTOS.pastelHoodies],
    ["tees", "تيشيرتات", "Tees", PHOTOS.teeRail],
    ["bottoms", "بناطيل", "Bottoms", PHOTOS.sweatpants],
    ["shoes", "أحذية", "Shoes", PHOTOS.sneakers],
    ["bags", "حقائب", "Bags", PHOTOS.messenger],
    ["shirts", "قمصان", "Shirts", PHOTOS.shirtRack],
    ["prints", "طباعات", "Graphic prints", PHOTOS.printTees],
    ["blanks", "سادة", "Blanks", PHOTOS.blackHoodieRack],
  ],
  products: [
    ["drop07-heavy-hoodie", "hoodies", "هودي الإصدار ٠٧ ثقيل", "Drop 07 Heavy Hoodie", PHOTOS.sageHoodie, 1650, { isFeatured: true, rating: 4.9, sold90: 132 }],
    ["washed-hoodie-duo", "hoodies", "هودي مغسول", "Washed Hoodie", PHOTOS.hoodiePair, 1450, { compareAtPrice: 1750, sold90: 58 }],
    ["black-logo-hoodie", "blanks", "هودي أسود سادة", "Black Blank Hoodie", PHOTOS.blackHoodieRack, 1550, { rating: 4.8, sold90: 44 }],
    ["camo-tee", "tees", "تيشيرت مموّه", "Camo Tee", pexels(12262102, 900), 700, { sold90: 40 }],
    ["plant-print-tee", "prints", "تيشيرت طباعة نبات", "Plant Print Tee", PHOTOS.printTees, 650, { rating: 4.7, sold90: 61 }],
    ["heavy-tee-pair", "tees", "تيشيرتان ثقيلان", "Heavy Tee Pair", pexels(18186105, 900), 1100, { compareAtPrice: 1300, sold90: 33 }],
    ["lounge-joggers", "bottoms", "بنطلون جوجر", "Lounge Joggers", pexels(31961168, 900), 950, { rating: 4.7, sold90: 97 }],
    ["drawstring-sweatpants", "bottoms", "بنطلون سويت برباط", "Drawstring Sweatpants", PHOTOS.sweatpants, 900, { sold90: 21 }],
    ["grey-canvas-sneakers", "shoes", "حذاء رياضي كانفاس رمادي", "Grey Canvas Sneakers", PHOTOS.sneakers, 1300, { sold90: 18 }],
    ["leather-messenger", "bags", "حقيبة كتف جلد", "Leather Messenger", PHOTOS.messenger, 1300, { inStock: false, sold90: 39 }],
    ["oversized-work-shirt", "shirts", "قميص بمقاس واسع", "Oversized Work Shirt", PHOTOS.shirtRack, 1150, { sold90: 26 }],
    // Two more hoodies, so the hoodies carousel fills its row of four.
    ["pastel-hoodie", "hoodies", "هودي بألوان فاتحة", "Pastel Hoodie", pexels(9594667, 900), 1400, { sold90: 16 }],
    ["black-heavy-hoodie", "hoodies", "هودي أسود ثقيل", "Black Heavy Hoodie", PHOTOS.blackHoodieRack, 1600, { sold90: 14 }],
  ],
});
