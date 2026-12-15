/**
 * Fokhar's demo store and its own content (`fokhar` with no niche pack): the
 * tree template's ceramics shop and catalogue, the products in a new order so
 * the home's two newest grids each mix plates, mugs and bowls.
 *
 * Photos: Pexels, checked by eye for the tree template (2026-10-21): unglazed
 * and glazed plates, mugs, bowls and vases on workshop tables and shelves. No
 * people, no hands, no logos; no new photo. Bento: the painted mug pair
 * (7674564); making steps: raw plates (6611494), a glazing table (7375048),
 * fired mugs (6611187); photo wall: the five scenes the customer photos used
 * (6909856, 29312155, 7674562, 33784550, 7674544); about: the workshop shelf
 * (15440777); tiles and products as before.
 *
 * Gone with the tree template: the customers' photo handles (invented), the
 * delivery timetable, the Fustat address of the shop's name, and "on the
 * wheel" (a making claim the seller's pieces may not share).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  mugPair: pexels(7674564, 900),
  mugPairWide: pexels(7674564),
  dinnerSet: pexels(6213678, 900),
  rawPlates: pexels(6611494, 900),
  whitePlates: pexels(6611496, 900),
  bluePlates: pexels(10900768, 900),
  rawCups: pexels(4830752, 900),
  glazeTable: pexels(7375048, 900),
  firedMugs: pexels(6611187, 900),
  glazedMugs: pexels(27682102, 900),
  stonewareMugs: pexels(31452624, 900),
  footedBowl: pexels(14380628, 900),
  bowlVase: pexels(11232062, 900),
  jugShelf: pexels(6692149, 900),
  workshopShelf: pexels(15440777),
  windowsill: pexels(6909856, 900),
  lotusBowls: pexels(29312155, 900),
  whiteTable: pexels(7674562, 900),
  mugPile: pexels(33784550, 900),
  mugTray: pexels(7674544, 900),
};

/** Fokhar's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أطباق وأكواب وأوعية من الخزف", "Ceramic plates, mugs and bowls"),
    L("المقاس وطريقة العناية لكل قطعة", "Size and care for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("أطباق وأكواب وفناجين وأطقم سفرة من الخزف.", "Ceramic plates, mugs, cups and dinner sets.") },
  hero: {
    alt: L("كوبان من الخزف مرسومان يدويًا", "Two hand-painted ceramic mugs"),
    eyebrow: L("أطباق وأكواب", "Plates and mugs"),
    title: L("خزف لكل سفرة", "Ceramics for every table"),
    line: L("أطباق وأكواب وفناجين وأطقم سفرة من الخزف.", "Ceramic plates, mugs, cups and dinner sets."),
    cta: L("تسوّق الخزف", "Shop ceramics"),
  },
  trust: [
    { title: L("خزف", "Ceramic"), line: L("أطباق وأكواب وأوعية", "Plates, mugs and bowls") },
    { title: L("تفاصيل واضحة", "Clear details"), line: L("المقاس والعناية لكل قطعة", "Size and care for every piece") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("قطع فردية وأطقم كاملة", "Single pieces and full sets") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: { primary: { title: L("وصل حديثًا", "New in"), line: L("أحدث قطع الخزف في المتجر.", "The newest ceramics in the shop.") } },
  features: {
    title: L("كيف يُصنع الخزف", "How ceramics are made"),
    items: [
      { alt: L("أطباق من الطين قبل الحرق", "Clay plates before firing"), title: L("التشكيل", "Shaping"), line: L("يُشكَّل الطين في صورة طبق أو كوب.", "The clay is shaped into a plate or a mug.") },
      { alt: L("طاولة عليها قطع خزف وأوعية تزجيج", "A table of pieces and glaze pots"), title: L("التزجيج", "Glazing"), line: L("تُغطّى القطعة بطبقة التزجيج.", "The piece is coated in glaze.") },
      { alt: L("أكواب فخار بعد الحرق", "Clay mugs after firing"), title: L("الحرق", "Firing"), line: L("تُحرق القطعة في الفرن على حرارة عالية.", "It is fired in a hot kiln.") },
    ],
  },
  lookbook: { line: L("أطباق وأكواب وأوعية", "Plates, mugs and bowls") },
  custom: {
    "wall-0": L("أوعية خزف على حافة نافذة", "Ceramic bowls on a window sill"),
    "wall-1": L("أوعية خزف بشكل زهرة اللوتس", "Lotus-shaped ceramic bowls"),
    "wall-2": L("أطباق وأكواب بيضاء على طاولة", "White plates and mugs on a table"),
    "wall-3": L("أكواب خزف متراصة", "A stack of ceramic mugs"),
    "wall-4": L("أكواب خزف على صينية", "Ceramic mugs on a tray"),
  },
  newsletter: {
    title: L("اعرف القطع الجديدة أولًا", "Hear about new pieces first"),
    line: L("نراسلك عند وصول أطباق وأكواب جديدة.", "We write when new plates and mugs arrive."),
  },
  about: {
    line: L("أطباق وأكواب من الخزف.", "Ceramic plates and mugs."),
    alt: L("قطع فخار على رف", "Clay pieces on a shelf"),
    title: L("خزف للاستخدام اليومي", "Ceramics for everyday use"),
    text: L(
      "نختار أطباقًا وأكوابًا وأطقم سفرة من الخزف، ونعرض المقاس وطريقة العناية لكل قطعة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose ceramic plates, mugs and dinner sets, with the size and care of every piece.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو قطعة أو طلب.", "Ask about a size, a piece or an order."),
  },
  faq: {
    line: L("العناية والاستخدام والطلب.", "Care, use and ordering."),
    items: [
      { question: L("هل تناسب القطع غسالة الأطباق والميكروويف؟", "Is a piece dishwasher and microwave safe?"), answer: L("وصف كل قطعة يذكر إن كانت تناسب غسالة الأطباق والميكروويف.", "Each piece's description says whether it suits the dishwasher and microwave.") },
      { question: L("أين أجد مقاس القطعة؟", "Where do I find a piece's size?"), answer: L("المقاس والسعة مكتوبان في صفحة كل قطعة.", "Each piece's page lists its size and capacity.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.mugPairWide, tall: PHOTOS.mugPair },
    story: PHOTOS.workshopShelf,
    features: [PHOTOS.rawPlates, PHOTOS.glazeTable, PHOTOS.firedMugs],
    lookbook: [PHOTOS.windowsill, PHOTOS.lotusBowls, PHOTOS.whiteTable, PHOTOS.mugPile, PHOTOS.mugTray],
  },
};

export const DEMO = demoStore({
  name: L("فَخّار", "Fokhar"),
  description: L("أطباق وأكواب من الخزف.", "Ceramic plates and mugs."),
  categories: [
    // Mugs first, so the category carousel (the 1st category) shows a full row.
    ["mugs", "أكواب", "Mugs", PHOTOS.glazedMugs],
    ["plates", "أطباق", "Plates", PHOTOS.whitePlates],
    ["bowls-vases", "أوعية ومزهريات", "Bowls & vases", PHOTOS.jugShelf],
    ["cups", "فناجين", "Cups", PHOTOS.rawCups],
    ["dinner-sets", "أطقم سفرة", "Dinner sets", PHOTOS.dinnerSet],
  ],
  // Newest first: the first four and the next four each mix plates, mugs and bowls.
  products: [
    ["stoneware-dinner-set", "dinner-sets", "طقم عشاء حجري لستة أفراد", "Stoneware Dinner Set for Six", PHOTOS.dinnerSet, 2450, { isFeatured: true, rating: 4.8, sold90: 132 }],
    ["hand-painted-mug-pair", "mugs", "كوبان مرسومان يدويًا", "Hand-Painted Mug Pair", PHOTOS.mugPair, 420, { isFeatured: true, rating: 4.9, sold90: 88 }],
    ["white-plate-set", "plates", "طقم أطباق بيضاء ٦ قطع", "White Plate Set of 6", PHOTOS.whitePlates, 1250, { sold90: 64 }],
    ["footed-bowl", "bowls-vases", "طبق تقديم بقاعدة", "Footed Serving Bowl", PHOTOS.footedBowl, 560, { sold90: 33 }],
    ["raw-clay-cups", "cups", "٤ فناجين طين خام", "Raw Clay Cups, Set of 4", PHOTOS.rawCups, 380, { sold90: 70 }],
    ["blue-glaze-plates", "plates", "أطباق مزججة زرقاء", "Blue-Glaze Plates", PHOTOS.bluePlates, 1450, { compareAtPrice: 1700, sold90: 41 }],
    ["bowl-and-vase", "bowls-vases", "وعاء ومزهرية", "Bowl & Vase Pair", PHOTOS.bowlVase, 890, { sold90: 28 }],
    ["glazed-mug-set", "mugs", "طقم أكواب مزججة", "Glazed Mug Set", PHOTOS.glazedMugs, 640, { rating: 4.8, sold90: 57 }],
    ["stoneware-mugs", "mugs", "أكواب حجرية مدخنة", "Smoked Stoneware Mugs", PHOTOS.stonewareMugs, 520, { sold90: 46 }],
    ["kiln-fired-mugs", "mugs", "أكواب فخار محروقة في الفرن", "Kiln-Fired Clay Mugs", PHOTOS.firedMugs, 480, { sold90: 31 }],
    ["clay-jug", "bowls-vases", "إبريق فخار", "Clay Jug", PHOTOS.jugShelf, 740, { inStock: false, sold90: 19 }],
  ],
});
