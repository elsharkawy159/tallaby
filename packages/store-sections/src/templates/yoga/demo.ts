/**
 * Sukoon's demo store and its own content (`yoga` with no niche pack): Sukoon
 * Studio's shop, the tree look's catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-21): empty
 * studios, rolled mats, cork blocks, a strap, bolsters and blankets, pilates
 * balls and singing bowls. No people, no hands or feet, no logos; no new
 * photo. Hero: the empty studio (37573625), as before; story and about: the
 * studio by day (39236379); props: the cork blocks, strap, bolsters and
 * blankets.
 *
 * Gone with the tree look: the teachers (named people), class booking and
 * class times (a service the seller may not offer) and the customers' quotes
 * (no invented reviews).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * materials and sizes, no health or wellbeing claim. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  studio: pexels(37573625, 1600),
  studioTall: pexels(37573625, 1000),
  studioBright: pexels(39236379, 1600),
  blueMat: pexels(16143599, 900),
  blackMats: pexels(4325462, 900),
  yellowMat: pexels(4028197, 900),
  lilacMat: pexels(4793328, 900),
  outdoorMat: pexels(7880203, 900),
  matRack: pexels(7318664, 900),
  corkBlocks: pexels(6752163, 900),
  strap: pexels(35225488, 900),
  bolsters: pexels(8437013, 900),
  blankets: pexels(38470685, 900),
  pilatesBalls: pexels(25596889, 900),
  bowls: pexels(10923829, 900),
};

/** Sukoon's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("سجادات وبلوكات وأحزمة", "Mats, blocks and straps"),
    L("السمك والمقاس والخامة في صفحة كل منتج", "Thickness, size and material on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("سجادات وأدوات لليوجا والبيلاتس والتأمل.", "Mats and props for yoga, pilates and meditation.") },
  hero: {
    alt: L("استوديو يوجا خالٍ به سجادات مفرودة", "An empty yoga studio with mats laid out"),
    eyebrow: L("أدوات اليوجا والبيلاتس", "Yoga and pilates gear"),
    title: L("سجادات وأدوات يوجا", "Yoga mats and props"),
    line: L("سجادات وبلوكات فلين وأحزمة، والسمك والخامة في صفحة كل منتج.", "Mats, cork blocks and straps, with the thickness and material on every product page."),
    cta: L("تسوّق السجادات", "Shop mats"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: { primary: { title: L("الأكثر طلبًا", "Most popular"), line: L("سجادات وأدوات يختارها العملاء أكثر.", "The mats and props customers pick most.") } },
  story: {
    alt: L("استوديو يوجا في النهار", "A yoga studio by day"),
    eyebrow: L("من نحن", "About us"),
    title: L("أدوات لكل تمرين", "Gear for every practice"),
    text: L("نختار سجادات وبلوكات وأحزمة ووسائد، ونكتب مقاس كل منتج وخامته بوضوح.", "We choose mats, blocks, straps and bolsters, and list every product's size and material clearly."),
    cta: L("اعرف المزيد", "Learn more"),
  },
  features: {
    title: L("أدوات التمرين", "Props for your practice"),
    items: [
      { title: L("بلوكات فلين", "Cork blocks"), line: L("بلوكات خفيفة بأحجام مختلفة.", "Light blocks in several sizes."), alt: L("زوج بلوكات فلين", "A pair of cork blocks") },
      { title: L("أحزمة", "Straps"), line: L("أحزمة قطنية بأطوال مختلفة.", "Cotton straps in several lengths."), alt: L("حزام يوجا قطني ملفوف", "A rolled cotton yoga strap") },
      { title: L("وسائد", "Bolsters"), line: L("وسائد أسطوانية ومستطيلة.", "Round and flat bolsters."), alt: L("وسائد يوجا أسطوانية", "Round yoga bolsters") },
      { title: L("بطانيات", "Blankets"), line: L("بطانيات قطن وصوف مطوية.", "Folded cotton and wool blankets."), alt: L("بطانيات يوجا مطوية", "Folded yoga blankets") },
    ],
  },
  trust: [
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("السمك والمقاس لكل سجادة", "Thickness and size for every mat") },
    { title: L("خامات واضحة", "Clear materials"), line: L("الخامة في صفحة كل منتج", "The material on every product page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اشترك في النشرة", "Join the newsletter"),
    line: L("نراسلك عند وصول سجادات وأدوات جديدة.", "We write when new mats and props arrive."),
  },
  about: {
    line: L("سجادات وأدوات لليوجا والبيلاتس والتأمل.", "Mats and props for yoga, pilates and meditation."),
    alt: L("استوديو يوجا في النهار", "A yoga studio by day"),
    title: L("أدوات لكل تمرين", "Gear for every practice"),
    text: L(
      "نختار سجادات وبلوكات وأحزمة وأدوات استرخاء، ونعرض مقاس وخامة كل منتج بوضوح.\nتواصل معنا لأي سؤال عن منتج أو مقاس.",
      "We choose mats, blocks, straps and restore props, and show every product's size and material clearly.\nContact us with any question about a product or size.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن سجادة أو أداة.", "Ask about a mat or a prop."),
  },
  faq: {
    line: L("السجادات والأدوات والطلبات.", "Mats, props and orders."),
    items: [
      { question: L("كيف أختار سمك السجادة؟", "How do I choose a mat's thickness?"), answer: L("سمك كل سجادة ومقاسها وخامتها في صفحتها.", "Each mat's page gives its thickness, size and material.") },
      { question: L("هل يمكن استبدال السجادة؟", "Can I swap my mat?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.studio, tall: PHOTOS.studioTall },
    story: PHOTOS.studioBright,
    features: [PHOTOS.corkBlocks, PHOTOS.strap, PHOTOS.bolsters, PHOTOS.blankets],
  },
};

export const DEMO = demoStore({
  name: L("سكون ستوديو", "Sukoon Studio"),
  description: L("سجادات وبلوكات وأدوات يوجا وبيلاتس.", "Mats, blocks and yoga and pilates props."),
  categories: [
    ["mats", "سجادات", "Mats", PHOTOS.blueMat],
    ["props", "بلوكات وأحزمة", "Blocks & straps", PHOTOS.corkBlocks],
    ["rest", "استرخاء", "Restore", PHOTOS.bolsters],
    ["travel", "للسفر", "Travel", PHOTOS.yellowMat],
    ["storage", "تخزين", "Storage", PHOTOS.matRack],
    ["blankets", "بطانيات", "Blankets", PHOTOS.blankets],
    ["pilates", "بيلاتس", "Pilates", PHOTOS.pilatesBalls],
    ["meditation", "تأمل", "Meditation", PHOTOS.bowls],
  ],
  products: [
    ["sage-yoga-mat", "mats", "سجادة يوجا ٦ مم", "Yoga Mat 6 mm", PHOTOS.blueMat, 890, { isFeatured: true, rating: 4.8, sold90: 142 }],
    ["thick-training-mat", "mats", "سجادة تمرين سميكة ١٠ مم", "Thick Training Mat 10 mm", PHOTOS.blackMats, 690, { sold90: 120 }],
    ["travel-mat", "travel", "سجادة خفيفة للسفر", "Light Travel Mat", PHOTOS.yellowMat, 750, { compareAtPrice: 890, sold90: 64 }],
    ["mat-and-bottle", "mats", "سجادة وزجاجة ماء", "Mat and Glass Bottle", PHOTOS.lilacMat, 990, { sold90: 48 }],
    ["garden-mat", "mats", "سجادة للحديقة", "Outdoor Mat", PHOTOS.outdoorMat, 640, { sold90: 30 }],
    ["cork-block-pair", "props", "زوج بلوكات فلين", "Cork Block Pair", PHOTOS.corkBlocks, 420, { isFeatured: true, rating: 4.9, sold90: 210 }],
    ["cotton-strap", "props", "حزام يوجا قطني", "Cotton Yoga Strap", PHOTOS.strap, 180, { sold90: 98 }],
    ["wall-mat-rack", "storage", "حامل سجادات جداري", "Wall Mat Rack", PHOTOS.matRack, 1150, { inStock: false, sold90: 12 }],
    ["round-bolster", "rest", "وسادة يوجا أسطوانية", "Yoga Bolster", PHOTOS.bolsters, 780, { sold90: 44 }],
    ["wool-blanket", "blankets", "بطانية يوجا", "Yoga Blanket", PHOTOS.blankets, 560, { compareAtPrice: 650, sold90: 36 }],
    ["pilates-ball", "pilates", "كرة بيلاتس صغيرة", "Small Pilates Ball", PHOTOS.pilatesBalls, 260, { sold90: 77 }],
    ["singing-bowl-set", "meditation", "طقم أوعية تأمل", "Singing Bowl Set", PHOTOS.bowls, 1450, { rating: 4.7, sold90: 18 }],
  ],
});
