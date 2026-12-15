/**
 * Stride's demo store and its own content (`stride` with no niche pack):
 * Khatwa, the tree look's running shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20): trainers and
 * a bottle on grass, mats, bands, ropes, a watch and earbuds. No people and
 * no brand marks; no new photo. Ticket: the trainers on grass (7880188), as
 * before, with the coloured mats (40074772) and the earbuds (8858287) as its
 * tiles (the tree ticket's three photos); checks and about: the ropes and
 * dumbbells (6339721).
 *
 * Gone with the tree look: the runners' messages (no invented reviews).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * sizes and specs, no comfort, performance or health claim. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  trainers: pexels(7880188, 1600),
  trainersSmall: pexels(7880188, 900),
  colourMats: pexels(40074772, 900),
  rolledMats: pexels(4325439, 900),
  buds: pexels(8858287, 900),
  watch: pexels(13007642, 900),
  rope: pexels(8032842, 900),
  ropes: pexels(6339719, 900),
  ropesWide: pexels(6339721, 1200),
  matDumbbells: pexels(5412251, 900),
  bands: pexels(16695681, 900),
  powerBank: pexels(3921704, 900),
};

/** Stride's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أحذية وأدوات للجري والتمرين", "Running and training gear"),
    L("تفاصيل ومقاسات واضحة لكل منتج", "Clear details and sizes for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("أحذية وأدوات للجري والتمرين والاستشفاء.", "Shoes and gear for running, training and recovery.") },
  hero: {
    alt: L("حذاء جري وزجاجة ماء على العشب", "Running shoes and a bottle on grass"),
    eyebrow: L("موسم الجري", "Running season"),
    title: L("أحذية وأدوات الجري", "Running shoes and gear"),
    line: L("أحذية جري وحبال وسجادات وساعات، والمقاسات في صفحة كل منتج.", "Running shoes, ropes, mats and watches, with sizes on every product page."),
    cta: L("تسوّق الجري", "Shop running"),
  },
  slides: [
    { alt: L("سجادات تمرين ملوّنة ملفوفة", "Rolled coloured exercise mats"), title: L("سجادات واستشفاء", "Recovery and mats") },
    { alt: L("سماعات رياضية لاسلكية", "Wireless sport earbuds"), title: L("سماعات وساعات", "Audio and watches") },
  ],
  categories: { title: L("تسوّق حسب التمرين", "Shop by session") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الأحذية والأدوات التي يختارها العملاء أكثر.", "The shoes and gear customers pick most.") } },
  story: { alt: L("حبال تمرين ودمبل على أرضية صالة", "Training ropes and dumbbells on a gym floor") },
  features: {
    eyebrow: L("مع كل منتج", "With every product"),
    title: L("ما تجده في صفحة كل منتج", "What every product page lists"),
    items: [
      { title: L("جدول المقاسات", "A size chart"), line: L("لكل حذاء جدول مقاسات في صفحته.", "Every shoe's page has a size chart.") },
      { title: L("المواصفات", "Specs"), line: L("الخامة والوزن والمقاس لكل أداة.", "Material, weight and size for every item.") },
      { title: L("صور واضحة", "Clear photos"), line: L("صور كل منتج من أكثر من زاوية.", "Photos of each product from several angles.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن مقاس أو منتج.", "Contact us with any question about a size or product.") },
    ],
  },
  trust: [
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("جدول مقاسات لكل حذاء", "A size chart for every shoe") },
    { title: L("تشكيلة للجري", "A range for running"), line: L("أحذية وسجادات وساعات", "Shoes, mats and watches") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("جديد أدوات الجري", "New running gear"),
    line: L("نراسلك عند وصول أحذية وأدوات جديدة.", "We write when new shoes and gear arrive."),
  },
  about: {
    line: L("أحذية وأدوات للجري والتمرين والاستشفاء.", "Shoes and gear for running, training and recovery."),
    alt: L("حبال تمرين ودمبل", "Training ropes and dumbbells"),
    title: L("أدوات لكل تمرين", "Gear for every session"),
    text: L(
      "نختار أحذية الجري وأدوات التمرين والاستشفاء، ونعرض مقاسات ومواصفات كل منتج بوضوح.\nتواصل معنا لأي سؤال عن مقاس أو منتج.",
      "We choose running shoes and training and recovery gear, and show every product's sizes and specs clearly.\nContact us with any question about a size or a product.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو منتج.", "Ask about a size or a product."),
  },
  faq: {
    line: L("المقاسات والطلبات والاستبدال.", "Sizes, orders and exchanges."),
    items: [
      { question: L("كيف أختار مقاس الحذاء؟", "How do I choose a shoe size?"), answer: L("جدول المقاسات في صفحة كل حذاء. تواصل معنا إن لم تكن متأكدًا.", "Every shoe's page has a size chart. Contact us if you are not sure.") },
      { question: L("ماذا لو لم يكن المقاس مناسبًا؟", "What if the size is wrong?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.trainers, tall: PHOTOS.trainersSmall },
    slides: [PHOTOS.colourMats, PHOTOS.buds],
    story: PHOTOS.ropesWide,
  },
};

export const DEMO = demoStore({
  name: L("خطوة", "Khatwa"),
  description: L("أدوات جري واستشفاء لكل خطوة.", "Running and recovery gear for every step."),
  categories: [
    ["running", "الجري", "Running", PHOTOS.trainersSmall],
    ["recovery", "يوجا واستشفاء", "Yoga & recovery", PHOTOS.colourMats],
    ["tech", "ساعات وسماعات", "Watches & audio", PHOTOS.watch],
  ],
  products: [
    ["daily-trainer", "running", "حذاء جري يومي", "Daily Run Trainer", PHOTOS.trainersSmall, 2350, { isFeatured: true, rating: 4.8, sold90: 260 }],
    ["run-kit-bottle", "running", "زجاجة جري معزولة", "Insulated Run Bottle", PHOTOS.rope, 390, { sold90: 140 }],
    ["speed-rope", "running", "حبل قفز سريع", "Speed Jump Rope", PHOTOS.ropes, 280, { compareAtPrice: 340, sold90: 96 }],
    ["colour-yoga-mat", "recovery", "سجادة يوجا ملوّنة", "Colour Yoga Mat", PHOTOS.colourMats, 650, { rating: 4.7, sold90: 188 }],
    ["thick-recovery-mat", "recovery", "سجادة تمارين سميكة", "Thick Recovery Mat", PHOTOS.rolledMats, 790, { sold90: 70 }],
    ["band-trio", "recovery", "طقم ٣ حبال مقاومة", "Resistance Band Trio", PHOTOS.bands, 450, { isFeatured: true, sold90: 152 }],
    ["mat-and-weights", "recovery", "سجادة ودمبل خفيف", "Mat & Light Weights", PHOTOS.matDumbbells, 1150, { compareAtPrice: 1350, sold90: 48 }],
    ["gps-run-watch", "tech", "ساعة جري GPS", "GPS Run Watch", PHOTOS.watch, 3450, { rating: 4.6, sold90: 64 }],
    ["sport-buds", "tech", "سماعة رياضية لاسلكية", "Wireless Sport Buds", PHOTOS.buds, 1290, { sold90: 110 }],
    ["pocket-power-bank", "tech", "شاحن متنقل صغير", "Pocket Power Bank", PHOTOS.powerBank, 690, { inStock: false, sold90: 35 }],
  ],
});
