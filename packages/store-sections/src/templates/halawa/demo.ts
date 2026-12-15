/**
 * Halawa's demo store and its own content (`halawa` with no niche pack):
 * Halawet Zaman, an oriental sweets shop, the tree look's catalogue (Pexels,
 * each checked by eye 2026-10-21: pistachio basbousa, konafa, konafa nests,
 * a qatayef platter, maamoul, butter cookies in a tin, meshabek, syrup
 * balls, dates, a pudding bowl and a tea pot on a mat; no people, no hands,
 * no logos).
 *
 * Ticket: the basbousa tray (10395259), with the qatayef platter and the
 * dates beside it; story and about: the tea pot on a mat (32148345). Dropped
 * from the tree look: "since 1975", the shop's timeline and street address
 * (a seller's facts), how many days each sweet keeps (a claim), "fresh
 * batches" and the ratings.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  basbousa: pexels(10395259, 900),
  basbousaWide: pexels(10395259, 1600),
  konafa: pexels(36691304, 900),
  nests: pexels(25810607, 900),
  qatayef: pexels(36355419, 900),
  maamoul: pexels(17255896, 900),
  cookies: pexels(5985991, 900),
  meshabek: pexels(39852669, 900),
  syrupBalls: pexels(15014918, 900),
  dates: pexels(36094809, 900),
  pudding: pexels(29177191, 900),
  teaWide: pexels(32148345, 1200),
};

/** Halawa's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بسبوسة وكنافة وكحك وغريبة", "Basbousa, konafa, kahk and ghorayeba"),
    L("الوزن والحجم في صفحة كل صنف", "Weight and size on every item's page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("حلويات شرقية في صوانٍ وعلب.", "Oriental sweets in trays and boxes.") },
  hero: {
    alt: L("صينية بسبوسة بالفستق", "A tray of pistachio basbousa"),
    eyebrow: L("حلويات شرقية", "Oriental sweets"),
    title: L("بسبوسة وكنافة وكحك", "Basbousa, konafa and kahk"),
    line: L("صوانٍ وعلب بأحجام مختلفة.", "Trays and boxes in several sizes."),
    cta: L("تسوّق الصواني", "Shop trays"),
  },
  slides: [
    {
      alt: L("طبق قطايف", "A platter of qatayef"),
      eyebrow: L("علب", "Boxes"),
      title: L("علب حلويات مشكلة", "Mixed sweet boxes"),
      line: L("أصناف مختلفة في علبة واحدة.", "Several kinds in one box."),
      cta: L("تسوّق العلب", "Shop boxes"),
    },
    {
      alt: L("طبق بلح", "A plate of dates"),
      eyebrow: L("الموسم", "In season"),
      title: L("بلح وكحك المواسم", "Dates and festive kahk"),
      line: L("أصناف رمضان والعيد.", "Ramadan and Eid favourites."),
      cta: L("تسوّق الآن", "Shop now"),
    },
  ],
  categories: { title: L("ماذا تشتهي؟", "What are you craving?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الصواني والعلب التي يطلبها العملاء أكثر.", "The trays and boxes customers order most.") } },
  story: {
    alt: L("براد شاي على مفرش خوص", "A tea pot on a woven mat"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("وصفات الحلويات الشرقية", "Classic oriental recipes"),
    text: L("بسبوسة وكنافة وغريبة وكحك بالسمن البلدي، في صوانٍ وعلب بأحجام مختلفة.", "Basbousa, konafa, ghorayeba and kahk made with ghee, in trays and boxes of several sizes."),
    cta: L("اعرف المزيد", "Read more"),
  },
  features: {
    eyebrow: L("الحفظ", "Keeping them"),
    title: L("كيف تحفظ الحلويات", "How to keep your sweets"),
    items: [
      { title: L("الكنافة والبسبوسة", "Konafa and basbousa"), line: L("في الثلاجة، مغطاة.", "In the fridge, covered.") },
      { title: L("الكحك والغريبة", "Kahk and ghorayeba"), line: L("في علبة مغلقة بعيدًا عن الحرارة.", "In a closed tin away from heat.") },
      { title: L("المشبك ولقمة القاضي", "Meshabek and luqmet el adi"), line: L("في مكان جاف.", "Somewhere dry.") },
      { title: L("تفاصيل كل صنف", "Each item's details"), line: L("طريقة الحفظ في صفحة كل منتج.", "How to keep it is on each product page.") },
    ],
  },
  newsletter: {
    title: L("حلويات المواسم أولًا بأول", "Seasonal sweets as they arrive"),
    line: L("علب حلويات رمضان والعيد وأصناف الموسم.", "Ramadan and Eid sweet boxes and seasonal items."),
  },
  about: {
    line: L("حلويات شرقية: بسبوسة وكنافة وكحك.", "Oriental sweets: basbousa, konafa and kahk."),
    alt: L("براد شاي على مفرش خوص", "A tea pot on a woven mat"),
    title: L("وصفات الحلويات الشرقية", "Classic oriental recipes"),
    text: L(
      "بسبوسة وكنافة وغريبة وكحك بالسمن البلدي، في صوانٍ وعلب بأحجام مختلفة.\nولأي سؤال عن أصنافنا، تواصل معنا.",
      "Basbousa, konafa, ghorayeba and kahk made with ghee, in trays and boxes of several sizes.\nFor any question about our sweets, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن صينية لمناسبة.", "Ask about a tray for an occasion.") },
  faq: {
    line: L("الحفظ والطلب والهدايا.", "Keeping, ordering and gifts."),
    items: [
      { question: L("كيف أحفظ الحلويات؟", "How should I keep the sweets?"), answer: L("طريقة الحفظ مكتوبة في صفحة كل صنف.", "How to keep each item is on its page.") },
      { question: L("هل يمكنني إضافة ملاحظة على الطلب؟", "Can I add a note to my order?"), answer: L("نعم، اكتب ملاحظتك في خانة ملاحظات الطلب عند إتمامه.", "Yes, write it in the order notes at checkout.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكن إرجاع الحلويات؟", "Can sweets be returned?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.basbousaWide, tall: PHOTOS.basbousa },
    slides: [PHOTOS.qatayef, PHOTOS.dates],
    story: PHOTOS.teaWide,
  },
};

export const DEMO = demoStore({
  name: L("حلاوة زمان", "Halawet Zaman"),
  description: L("بسبوسة وكنافة وغريبة وكحك.", "Basbousa, konafa, ghorayeba and kahk."),
  categories: [
    ["trays", "صواني", "Trays", PHOTOS.basbousa],
    ["boxes", "علب هدايا", "Gift boxes", PHOTOS.qatayef],
    ["bakes", "مخبوزات", "Bakes", PHOTOS.cookies],
  ],
  products: [
    ["basbousa-tray", "trays", "صينية بسبوسة بالفستق", "Pistachio Basbousa Tray", PHOTOS.basbousa, 280, { isFeatured: true, sold90: 300 }],
    ["mixed-sweets-box", "boxes", "علبة حلويات مشكلة", "Mixed Sweets Box", PHOTOS.qatayef, 450, { sold90: 180 }],
    ["ghorayeba-500g", "bakes", "غريبة، ٥٠٠ جم", "Ghorayeba, 500 g", PHOTOS.cookies, 190, { sold90: 140 }],
    ["konafa-cream", "trays", "كنافة بالقشطة", "Konafa with Cream", PHOTOS.konafa, 340, { compareAtPrice: 390, sold90: 96 }],
    ["ramadan-box", "boxes", "علبة رمضان", "Ramadan Box", PHOTOS.dates, 890, { isFeatured: true, sold90: 61 }],
    ["konafa-nests", "trays", "عش البلبل بالفستق", "Pistachio Konafa Nests", PHOTOS.nests, 360, { sold90: 88 }],
    ["maamoul-kahk", "bakes", "كحك ومعمول، ١ كجم", "Kahk & Maamoul, 1 kg", PHOTOS.maamoul, 320, { sold90: 120 }],
    ["meshabek", "bakes", "مشبك، ٥٠٠ جم", "Meshabek, 500 g", PHOTOS.meshabek, 120, { sold90: 70 }],
    ["luqmet-el-adi", "trays", "لقمة القاضي", "Luqmet el Adi", PHOTOS.syrupBalls, 150, { sold90: 64 }],
    ["om-ali", "trays", "أم علي بالمكسرات", "Om Ali with Nuts", PHOTOS.pudding, 210, { inStock: false, sold90: 40 }],
  ],
});
