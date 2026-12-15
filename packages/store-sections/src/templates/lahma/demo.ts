/**
 * Lahma's demo store and its own content (`lahma` with no niche pack): El
 * Gazzar, a butcher's shop, the tree look's catalogue (Pexels, each checked
 * by eye 2026-10-21: a rib roast on a board, raw cuts with a pepper mill,
 * minced beef, kofta on a grill and on a plate, lamb chops, sausages, a pot
 * roast, a grilled steak and half a grilled chicken; no people, no hands, no
 * logos).
 *
 * Hero: the rib roast (33157191); banner: the raw cuts (28881694, wide);
 * story and about: the raw cuts. Dropped from the tree look: the "from EGP
 * 2,400" sticker (a price a seller sets), the delivery zones with times and
 * fees, the six buyer quotes and the ratings (no invented figures), and the
 * Eid box eyebrow (a season, not true all year).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  ribRoast: pexels(33157191, 900),
  ribRoastWide: pexels(33157191, 1600),
  rawCuts: pexels(28881694, 900),
  rawCutsWide: pexels(28881694, 1600),
  steakCut: pexels(36319691, 900),
  minced: pexels(128401, 900),
  koftaGrill: pexels(31249644, 900),
  koftaPlate: pexels(32986492, 900),
  lambChops: pexels(6281506, 900),
  sausages: pexels(10794112, 900),
  potRoast: pexels(6545671, 900),
  grilledSteak: pexels(28292008, 900),
  chicken: pexels(36895285, 900),
};

/** Lahma's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("لحم بقري وضاني ودواجن ومشويات", "Beef, lamb, poultry and grill cuts"),
    L("الوزن ونوع التقطيع لكل منتج", "Weight and cut type on every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("قطعيات لحوم ودواجن ومشويات.", "Cuts of meat, poultry and grill packs.") },
  hero: {
    alt: L("قطعية ريش على لوح خشب", "A rib cut on a wooden board"),
    eyebrow: L("لحوم ودواجن", "Meat and poultry"),
    title: L("قطعيات لحوم مختارة", "Chosen cuts of meat"),
    line: L("لحم بقري وضاني ودواجن ومشويات، بوزن واضح لكل قطعية.", "Beef, lamb, chicken and grill cuts, with a clear weight for every cut."),
    cta: L("تسوّق القطعيات", "Shop the cuts"),
  },
  categories: { title: L("ماذا ستطبخ اليوم؟", "What are you cooking today?"), line: L("لحم بقري وضاني ودواجن ومشويات وصناديق.", "Beef, lamb, chicken, grill cuts and boxes.") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("القطعيات التي يطلبها العملاء أكثر.", "The cuts customers order most.") } },
  features: {
    eyebrow: L("دليل القطعيات", "A guide to the cuts"),
    title: L("لكل قطعية طبختها", "A cut for every dish"),
    line: L("الوزن ونوع التقطيع في صفحة كل منتج.", "Weight and cut type on every product page."),
    items: [
      { title: L("لحم بقري", "Beef"), line: L("ستيك ومكعبات ولحم مفروم للطبخ والشوي.", "Steaks, cubes and mince for cooking and grilling.") },
      { title: L("لحم ضاني", "Lamb"), line: L("ريش وفخذ وكتف.", "Chops, leg and shoulder.") },
      { title: L("دواجن", "Poultry"), line: L("دجاج كامل وصدور وأوراك.", "Whole chickens, breasts and thighs.") },
      { title: L("جاهز للشوي", "Ready to grill"), line: L("كفتة وسجق ودجاج متبل.", "Kofta, sausage and marinated chicken.") },
    ],
  },
  banner: {
    alt: L("قطعيات لحم نيئة بجوار مطحنة فلفل", "Raw cuts of meat beside a pepper mill"),
    eyebrow: L("الصناديق", "Boxes"),
    title: L("صناديق لحوم بأوزان مختلفة", "Meat boxes in several weights"),
    line: L("محتوى كل صندوق ووزنه في صفحته.", "Each box's contents and weight are on its page."),
    cta: L("تسوّق الصناديق", "Shop boxes"),
  },
  trust: [
    { title: L("الوزن واضح", "Clear weights"), line: L("لكل قطعية وزنها وسعرها", "Weight and price for every cut") },
    { title: L("تقطيع مكتوب", "Cut type listed"), line: L("نوع التقطيع في صفحة كل منتج", "The cut type on every product page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("قبل أن تطلب", "Before you order") },
  newsletter: {
    title: L("اعرف القطعيات الجديدة", "Hear about new cuts"),
    line: L("نراسلك عند وصول قطعيات وصناديق جديدة.", "We write when new cuts and boxes arrive."),
  },
  about: {
    line: L("لحوم ودواجن ومشويات.", "Meat, poultry and grill cuts."),
    alt: L("قطعيات لحم على لوح", "Cuts of meat on a board"),
    title: L("قطعيات مختارة بعناية", "Cuts chosen with care"),
    text: L(
      "نختار القطعيات بعناية، ونعرض الوزن ونوع التقطيع لكل منتج بوضوح.\nولأي سؤال عن قطعية أو وزن، تواصل معنا.",
      "We choose every cut with care and show its weight and cut type clearly.\nFor any question about a cut or a weight, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن قطعية أو وزن.", "Ask about a cut or a weight.") },
  faq: {
    line: L("القطعيات والأوزان والحفظ.", "Cuts, weights and storage."),
    items: [
      { question: L("كيف أحفظ اللحوم بعد الاستلام؟", "How should I store meat once it arrives?"), answer: L("احفظها في الثلاجة فور الاستلام، أو في الفريزر لمدة أطول.", "Keep it in the fridge as soon as it arrives, or freeze it for longer.") },
      { question: L("أين أجد وزن القطعية؟", "Where do I find a cut's weight?"), answer: L("الوزن ونوع التقطيع مكتوبان في صفحة كل منتج.", "The weight and cut type are on every product page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.ribRoastWide, tall: PHOTOS.ribRoast }, banner: PHOTOS.rawCutsWide, story: PHOTOS.rawCuts },
};

export const DEMO = demoStore({
  name: L("الجزار", "El Gazzar"),
  description: L("لحوم ودواجن ومشويات.", "Meat, poultry and grill cuts."),
  categories: [
    ["beef", "لحم بلدي", "Beef", PHOTOS.steakCut],
    ["grill", "مشويات", "Grill", PHOTOS.koftaGrill],
    ["boxes", "صناديق", "Boxes", PHOTOS.rawCuts],
    ["lamb", "ضاني", "Lamb", PHOTOS.lambChops],
    ["chicken", "دجاج", "Chicken", PHOTOS.chicken],
    ["sausage", "سجق ومصنعات", "Sausage & deli", PHOTOS.sausages],
  ],
  products: [
    ["family-meat-box", "boxes", "بوكس لحم العائلة ٥ كيلو", "Family Meat Box, 5 kg", PHOTOS.rawCuts, 2400, { isFeatured: true, sold90: 120 }],
    ["kofta-1kg", "grill", "كفتة ١ كيلو", "Kofta Mix, 1 kg", PHOTOS.koftaGrill, 420, { sold90: 210 }],
    ["minced-beef-1kg", "beef", "لحم مفروم ١ كيلو", "Minced Beef, 1 kg", PHOTOS.minced, 380, { sold90: 200 }],
    ["kofta-plate", "grill", "كفتة مشوية جاهزة", "Ready Grilled Kofta", PHOTOS.koftaPlate, 460, { compareAtPrice: 520, sold90: 190 }],
    ["rib-roast", "beef", "ريش بالعضم", "Bone-In Rib Roast", PHOTOS.ribRoast, 1350, { sold90: 44 }],
    ["steak-cut", "beef", "ستيك بلدي ١ كيلو", "Local Steak, 1 kg", PHOTOS.steakCut, 520, { sold90: 90 }],
    ["lamb-chops", "lamb", "ريش ضاني ١ كيلو", "Lamb Chops, 1 kg", PHOTOS.lambChops, 640, { sold90: 66 }],
    ["beef-sausage", "sausage", "سجق بلدي ١ كيلو", "Beef Sausage, 1 kg", PHOTOS.sausages, 340, { sold90: 110 }],
    ["pot-roast-box", "boxes", "بوكس الروستو", "Pot Roast Box", PHOTOS.potRoast, 900, { sold90: 38 }],
    ["grill-steak-box", "boxes", "بوكس الشوي", "Grill Box", PHOTOS.grilledSteak, 1500, { inStock: false, sold90: 30 }],
    ["marinated-chicken", "chicken", "دجاج متبل للشوي", "Marinated Chicken", PHOTOS.chicken, 260, { sold90: 80 }],
  ],
});
