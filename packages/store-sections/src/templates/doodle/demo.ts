/**
 * Doodle's demo store and its own content (`doodle` with no niche pack): the
 * tree template's wooden toy shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree template (2026-10-20): wooden
 * blocks, animals, dinosaurs and vehicles. No children, parents or hands; no
 * new photo. Bento: wooden dinosaurs by the window (3663063); "why wood?" and
 * about: round wooden blocks (6188059); tiles and products as before.
 *
 * Gone with the tree template: the parents' photo reviews and their towns
 * (invented), the quote, "sturdy" and "no batteries" (claims the seller's
 * toys may not share) and the age lines (a template makes no age claim for a
 * toy).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  dinoWindow: pexels(3663063),
  dinoWindowTall: pexels(3663063, 900),
  numberBlocks: pexels(311268, 900),
  dinoTrio: pexels(3661194, 900),
  trucks: pexels(10831693, 900),
  safari: pexels(3663061, 900),
  blocksPillow: pexels(4964375, 900),
  seaFriends: pexels(3661242, 900),
  xylophone: pexels(6743166, 900),
  cat: pexels(1340376, 900),
  roundBlocks: pexels(6188059, 900),
  greenBlocks: pexels(34817526, 900),
};

/** Doodle's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("مكعبات وحيوانات وسيارات خشبية", "Wooden blocks, animals and vehicles"),
    L("الخامة والمقاس لكل لعبة", "Material and size for every toy"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ألعاب خشبية ومكعبات وحيوانات ملوّنة.", "Wooden toys, blocks and painted animals.") },
  hero: {
    alt: L("ديناصورات خشبية بجوار النافذة", "Wooden dinosaurs by the window"),
    eyebrow: L("ألعاب خشبية", "Wooden toys"),
    title: L("ألعاب ومكعبات من الخشب", "Wooden toys and blocks"),
    line: L("مكعبات وحيوانات وديناصورات وسيارات خشبية ملوّنة.", "Painted wooden blocks, animals, dinosaurs and vehicles."),
    cta: L("تسوّق الألعاب", "Shop toys"),
  },
  trust: [
    { title: L("خشب", "Wood"), line: L("ألعاب ومكعبات", "toys and blocks") },
    { title: L("تفاصيل واضحة", "Clear details"), line: L("الخامة والمقاس لكل لعبة", "Material and size for every toy") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("مكعبات وحيوانات وسيارات", "Blocks, animals and vehicles") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  categories: { title: L("ما الذي تبحث عنه؟", "What are you looking for?") },
  products: { primary: { title: L("الأكثر طلبًا", "Top picks"), line: L("الألعاب التي يختارها العملاء أكثر.", "The toys customers pick most.") } },
  story: {
    alt: L("مكعبات خشب مدوّرة ملوّنة", "Colourful round wooden blocks"),
    eyebrow: L("ألعاب خشبية", "Wooden toys"),
    title: L("لماذا الخشب؟", "Why wood?"),
    text: L(
      "يصبح المكعب سيارة أو بيتًا أو برجًا، واللعبة الخشبية تُلعب بأكثر من طريقة.",
      "A block becomes a car, a house or a tower: a wooden toy plays many ways.",
    ),
    cta: L("من نحن", "About us"),
  },
  features: {
    title: L("قبل أن تختار", "Before you choose"),
    items: [
      { title: L("الخامة", "Material"), line: L("خامة كل لعبة مكتوبة في صفحتها.", "Each toy's page lists its material.") },
      { title: L("المقاس", "Size"), line: L("أبعاد كل لعبة وعدد قطعها.", "Each toy's size and piece count.") },
      { title: L("تشكيلة متنوعة", "A wide range"), line: L("مكعبات وحيوانات وسيارات وموسيقى.", "Blocks, animals, vehicles and music.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن لعبة.", "Contact us with any question about a toy.") },
    ],
  },
  newsletter: {
    title: L("جديد الألعاب في بريدك", "New toys in your inbox"),
    line: L("نراسلك عند وصول ألعاب ومكعبات جديدة.", "We write when new toys and blocks arrive."),
  },
  about: {
    line: L("ألعاب خشبية ومكعبات للأطفال.", "Wooden toys and blocks for kids."),
    alt: L("مكعبات خشب مدوّرة ملوّنة", "Colourful round wooden blocks"),
    title: L("ألعاب تُلعب بأكثر من طريقة", "Toys that play many ways"),
    text: L(
      "نختار ألعابًا خشبية بسيطة تُلعب بأكثر من طريقة، ونكتب الخامة والمقاس لكل لعبة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose simple wooden toys that play many ways, and list each toy's material and size.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي لعبة أو طلب.", "Ask us about any toy or order."),
  },
  faq: {
    line: L("الخامات والمقاسات والطلب.", "Materials, sizes and ordering."),
    items: [
      { question: L("أين أجد خامة اللعبة ومقاسها؟", "Where do I find a toy's material and size?"), answer: L("الخامة والمقاس مكتوبان في صفحة كل لعبة.", "Each toy's page lists its material and size.") },
      { question: L("ماذا أفعل إذا كانت قطعة ناقصة؟", "What if a piece is missing?"), answer: L("تواصل معنا باسم اللعبة وصورة لها، وراجع صفحة سياسات المتجر.", "Contact us with the toy's name and a photo, and see the store's policy page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.dinoWindow, tall: PHOTOS.dinoWindowTall },
    story: PHOTOS.roundBlocks,
  },
};

export const DEMO = demoStore({
  name: L("دودل كيدز", "Doodle Kids"),
  description: L("ألعاب خشبية ومكعبات للأطفال.", "Wooden toys and blocks for kids."),
  categories: [
    ["blocks", "مكعبات", "Blocks", PHOTOS.numberBlocks],
    ["animals", "حيوانات", "Animals", PHOTOS.safari],
    ["builders", "ديناصورات", "Dinosaurs", PHOTOS.dinoTrio],
    ["vehicles", "سيارات وموسيقى", "Vehicles & music", PHOTOS.trucks],
    ["music", "موسيقى", "Music", PHOTOS.xylophone],
    ["sea", "حيوانات البحر", "Sea animals", PHOTOS.seaFriends],
    ["pull-along", "ألعاب بخيط للسحب", "Pull-along toys", PHOTOS.cat],
    ["sets", "باقات", "Bundles", PHOTOS.blocksPillow],
  ],
  products: [
    ["rainbow-blocks", "blocks", "مكعبات قوس قزح", "Rainbow Number Blocks", PHOTOS.numberBlocks, 650, { isFeatured: true, rating: 4.9, sold90: 330 }],
    ["round-blocks", "blocks", "مكعبات دائرية", "Round Blocks", PHOTOS.roundBlocks, 420, { sold90: 90 }],
    ["green-blue-blocks", "blocks", "مكعبات خضراء وزرقاء", "Green & Blue Blocks", PHOTOS.greenBlocks, 380, { sold90: 40 }],
    ["safari-friends", "animals", "حيوانات السفاري", "Safari Friends", PHOTOS.safari, 420, { rating: 4.8, sold90: 80 }],
    ["sea-friends", "sea", "حيوانات البحر", "Sea Friends", PHOTOS.seaFriends, 420, { sold90: 40 }],
    ["dino-trio", "builders", "ثلاثي الديناصورات", "Dino Trio", PHOTOS.dinoTrio, 560, { compareAtPrice: 650, sold90: 90 }],
    ["wooden-trucks", "vehicles", "سيارات خشبية", "Wooden Trucks", PHOTOS.trucks, 480, { rating: 4.8, sold90: 140 }],
    ["rainbow-xylophone", "music", "إكسيليفون قوس قزح", "Rainbow Xylophone", PHOTOS.xylophone, 390, { sold90: 60 }],
    ["playroom-starter", "sets", "طقم غرفة اللعب", "Playroom Starter", PHOTOS.blocksPillow, 1450, { isFeatured: true, sold90: 22 }],
    ["pull-along-cat", "pull-along", "قطة بخيط للسحب", "Pull-along Cat", PHOTOS.cat, 220, { inStock: false, sold90: 30 }],
    // The fourth blocks set, so the blocks carousel fills its row of four.
    ["mini-block-set", "blocks", "طقم مكعبات صغير", "Mini Block Set", PHOTOS.blocksPillow, 520, { sold90: 18 }],
  ],
});
