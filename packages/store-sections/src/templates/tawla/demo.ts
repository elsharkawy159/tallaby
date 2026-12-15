/**
 * Tawla's demo store and its own content (`tawla` with no niche pack): the
 * tree template's table linen shop and catalogue, unchanged but for its name
 * (no longer the transliterated «تكستايل») and the runners' category
 * («مفارش طولية», which no longer holds the theme's name).
 *
 * Photos: Pexels, checked by eye for the tree template (2026-10-21): runners
 * on set tables, folded napkins, placemats, tea towels and washed linen. No
 * people, no hands, no logos or printed labels; no new photo. Hero: the
 * green runner on a wooden table (29051697); story and about: folded linen
 * napkins (6461392); tiles and products as before.
 *
 * Gone with the tree template: the buyers' quotes and their towns
 * (invented), the fabric claims ("pre-washed", "long fibre") and the care
 * table that set one wash temperature for every piece.
 *
 * Its copy never says «طاولة» or "Tawla": the Liquid checks refuse a theme's
 * name inside a section's settings («السفرة» says the table).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  greenTable: pexels(29051697),
  whiteRunner: pexels(16920748, 900),
  laceRunner: pexels(36858944, 900),
  stripedRunner: pexels(18556887, 900),
  stripedNapkins: pexels(4805238, 900),
  napkinTrio: pexels(4805775, 900),
  floralNapkins: pexels(7239438, 900),
  printedNapkins: pexels(6842168, 900),
  pastelNapkins: pexels(32795059, 900),
  placemat: pexels(34298802, 900),
  oliveStack: pexels(11733651, 900),
  blueTowel: pexels(30982093, 900),
  pinkTowel: pexels(30982829, 900),
  washedLinen: pexels(7232405, 900),
  rolledLinen: pexels(6850480, 900),
  foldedStack: pexels(6461392),
};

/** Tawla's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("مفارش ومناديل من الكتان والقطن", "Linen and cotton runners and napkins"),
    L("المقاس وطريقة العناية لكل قطعة", "Size and care for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("مفارش ومناديل ومناشف من الكتان والقطن.", "Runners, napkins and towels in linen and cotton.") },
  hero: {
    alt: L("سفرة خشبية عليها مفرش طولي أخضر وأطباق", "A wooden dining table with a green runner and plates"),
    eyebrow: L("كتان وقطن", "Linen and cotton"),
    title: L("منسوجات السفرة", "Linen for the table"),
    line: L("مفارش ومناديل سفرة ومناشف مطبخ من الكتان والقطن.", "Runners, napkins and tea towels in linen and cotton."),
    cta: L("تسوّق المنسوجات", "Shop linen"),
  },
  categories: { title: L("تسوّق حسب القطعة", "Shop by piece") },
  products: { primary: { title: L("وصل حديثًا", "New in"), line: L("أحدث المفارش والمناديل في المتجر.", "The newest runners and napkins in the shop.") } },
  features: {
    title: L("تفاصيل كل قطعة", "Every piece's details"),
    items: [
      { title: L("الخامة", "Fabric"), line: L("كتان أو قطن أو مزيج منهما، مكتوب بوضوح.", "Linen, cotton or a blend, clearly listed.") },
      { title: L("المقاس", "Size"), line: L("الطول والعرض لكل مفرش ومنديل.", "The length and width of every runner and napkin.") },
      { title: L("العناية", "Care"), line: L("طريقة الغسيل والكي في صفحة كل قطعة.", "Washing and ironing on every piece's page.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن مقاس أو خامة.", "Contact us with any question about a size or a fabric.") },
    ],
  },
  story: {
    alt: L("مناديل كتان ملوّنة مطوية فوق سطح خشبي", "Folded linen napkins in earthy colours on wood"),
    eyebrow: L("للسفرة والمطبخ", "For the table and kitchen"),
    title: L("مفارش ومناديل ومناشف", "Runners, napkins and towels"),
    text: L(
      "قطع من الكتان والقطن بألوان ونقوش مختلفة، ولكل قطعة مقاسها وطريقة العناية بها.",
      "Linen and cotton pieces in many colours and patterns, each with its size and care.",
    ),
    cta: L("من نحن", "About us"),
  },
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new pieces first"),
    line: L("نراسلك عند وصول مفارش ومناديل جديدة.", "We write when new runners and napkins arrive."),
  },
  about: {
    line: L("منسوجات السفرة من الكتان والقطن.", "Table linen in linen and cotton."),
    alt: L("مناديل كتان ملوّنة مطوية فوق سطح خشبي", "Folded linen napkins in earthy colours on wood"),
    title: L("كتان وقطن للسفرة", "Linen and cotton for the table"),
    text: L(
      "نختار مفارش ومناديل ومناشف من الكتان والقطن، ونعرض مقاس كل قطعة وطريقة العناية بها.\nتواصل معنا لأي سؤال عن مقاس أو خامة.",
      "We choose runners, napkins and towels in linen and cotton, and list every piece's size and care.\nContact us with any question about a size or a fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو خامة.", "Ask about a size or a fabric."),
  },
  faq: {
    line: L("المقاسات والخامات والعناية.", "Sizes, fabrics and care."),
    items: [
      { question: L("كيف أعتني بالكتان؟", "How do I care for linen?"), answer: L("طريقة الغسيل والكي مكتوبة في صفحة كل قطعة.", "Each piece's page sets out how to wash and iron it.") },
      { question: L("كيف أختار مقاس المفرش؟", "How do I choose a runner's size?"), answer: L("الطول والعرض مكتوبان في صفحة كل مفرش. تواصل معنا لأي سؤال.", "Each runner's page lists its length and width. Contact us with any question.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.greenTable, tall: PHOTOS.greenTable },
    story: PHOTOS.foldedStack,
  },
};

export const DEMO = demoStore({
  name: L("طاولة", "Tawla"),
  description: L("منسوجات السفرة من الكتان والقطن.", "Table linen in linen and cotton."),
  categories: [
    ["runners", "مفارش طولية", "Runners", PHOTOS.stripedRunner],
    ["napkins", "مناديل سفرة", "Napkins", PHOTOS.napkinTrio],
    ["kitchen-towels", "مناشف مطبخ", "Tea towels", PHOTOS.rolledLinen],
    ["placemats", "مفارش أطباق", "Placemats", PHOTOS.placemat],
    ["tablecloths", "مفارش سفرة", "Tablecloths", PHOTOS.washedLinen],
  ],
  products: [
    ["white-linen-runner", "runners", "مفرش طولي كتان أبيض ٢٫٤ متر", "White Linen Runner, 2.4 m", PHOTOS.whiteRunner, 450, { isFeatured: true, rating: 4.8, sold90: 120 }],
    ["striped-napkins", "napkins", "مناديل سفرة مخططة ٤ قطع", "Striped Napkins, Set of 4", PHOTOS.stripedNapkins, 380, { isFeatured: true, sold90: 140 }],
    ["linen-placemat", "placemats", "مفرش أطباق كتان", "Linen Placemat", PHOTOS.placemat, 290, { isFeatured: true, sold90: 96 }],
    ["napkin-trio", "napkins", "مناديل كتان ٣ ألوان", "Linen Napkin Trio", PHOTOS.napkinTrio, 340, { sold90: 74 }],
    ["floral-napkins", "napkins", "مناديل مشجرة ٦ قطع", "Floral Napkins, Set of 6", PHOTOS.floralNapkins, 560, { rating: 4.9, sold90: 58 }],
    ["block-print-napkins", "napkins", "مناديل مطبوعة يدويًا", "Block-Printed Napkins", PHOTOS.printedNapkins, 420, { compareAtPrice: 520, sold90: 47 }],
    ["pastel-napkins", "napkins", "مناديل باستيل ٤ قطع", "Pastel Napkins, Set of 4", PHOTOS.pastelNapkins, 360, { sold90: 66 }],
    ["striped-runner", "runners", "مفرش طولي مخطط ملوّن", "Striped Colour Runner", PHOTOS.stripedRunner, 480, { sold90: 52 }],
    ["lace-runner", "runners", "مفرش طولي قطن مشغول", "Cotton Lace Runner", PHOTOS.laceRunner, 520, { sold90: 31 }],
    ["washed-linen-tablecloth", "tablecloths", "مفرش سفرة كتان مغسول", "Washed Linen Tablecloth", PHOTOS.washedLinen, 1350, { compareAtPrice: 1550, sold90: 22 }],
    ["olive-napkin-stack", "napkins", "مناديل كتان زيتي ٦ قطع", "Olive Linen Napkins, Set of 6", PHOTOS.oliveStack, 540, { sold90: 39 }],
    ["blue-tea-towel", "kitchen-towels", "منشفة مطبخ مخططة زرقاء", "Blue Striped Tea Towel", PHOTOS.blueTowel, 160, { sold90: 110 }],
    ["pink-tea-towel", "kitchen-towels", "منشفة مطبخ مخططة وردية", "Pink Striped Tea Towel", PHOTOS.pinkTowel, 160, { inStock: false, sold90: 84 }],
  ],
});
