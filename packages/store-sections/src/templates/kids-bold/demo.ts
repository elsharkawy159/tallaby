/**
 * Farfoosh's demo store and its own content (`kids-bold` with no niche pack):
 * the tree look's toy and craft shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-28): toys, art
 * supplies and baby things only, no people or hands, no readable brand logos,
 * none used twice; no new photo. Collage: the rainbow stacker (6219121) large,
 * the game pawns (31674909) and the marble run (6692838) framed, the tree
 * carousel's three slides; story: the playroom (8535631); about: the crochet
 * basket (38724011); tiles and products as before.
 *
 * Gone with the tree look: the age lines (no age claim), the order-tracking
 * and phone lines of the header and footer (the kit chrome reads the store's
 * own contact details).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  slideRainbow: pexels(6219121, 1920),
  slidePawns: pexels(31674909, 1200),
  slideMarbleRun: pexels(6692838, 1200),
  playroom: pexels(8535631, 1200),
  crochetBasket: pexels(38724011, 1200),
  catWooden: pexels(6219103, 1200),
  catPlush: pexels(17419386, 1200),
  catPuzzles: pexels(7776189, 1200),
  catArts: pexels(5512623, 1200),
  catBlocks: pexels(34817524, 1200),
  catNursery: pexels(30161670, 1200),
};

/** Farfoosh's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ألعاب خشب وقطيفة ومكعبات", "Wooden toys, plush and blocks"),
    L("ألوان ورسم وبازل", "Crayons, crafts and puzzles"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ألعاب وأدوات رسم وتلوين بألوان مبهجة.", "Toys, arts and crafts in bright colours.") },
  hero: {
    alt: L("أفيال خشب على قوس قزح ملون", "Wooden elephants on a colourful rainbow stacker"),
    eyebrow: L("وصل حديثًا", "Just landed"),
    title: L("ألعاب بألوان مبهجة", "Bright, colourful toys"),
    line: L("ألعاب خشب وقطيفة ومكعبات وألوان للرسم.", "Wooden toys, plush, blocks and crayons."),
    cta: L("تسوّق الجديد", "Shop new in"),
    badges: [L("ألعاب خشب", "Wooden toys"), L("رسم وتلوين", "Arts and crafts"), L("بازل ومكعبات", "Puzzles and blocks")],
  },
  slides: [
    { alt: L("قطع ألعاب خشب ملونة", "Colourful wooden game pawns"), title: L("ألعاب ذكاء", "Games") },
    { alt: L("مسار كرات خشب ملون", "A colourful wooden marble run"), title: L("ألعاب خشب", "Wooden toys") },
  ],
  categories: { title: L("بماذا تريد أن تلعب اليوم؟", "What shall we play today?") },
  products: { primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("المنتجات الأكثر طلبًا في المتجر.", "The store's most ordered products.") } },
  story: {
    alt: L("ركن لعب بخشب فاتح وكرات ورق ملونة", "A play corner with light wood and paper pompoms"),
    eyebrow: L("من نحن", "About us"),
    title: L("ألعاب ملونة ومختارة", "Colourful, chosen toys"),
    text: L("ألعاب خشب وقطيفة وكروشيه، وبازل ومكعبات وألوان، مع تفاصيل كل منتج في صفحته.", "Wooden, plush and crochet toys, puzzles, blocks and crayons, with each product's details on its page."),
    cta: L("اعرف حكايتنا", "Our story"),
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("الخامة والمقاس لكل منتج", "Material and size for every product") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("ألعاب وبازل وألوان", "Toys, puzzles and crayons") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الألعاب الجديدة أولًا", "Hear about new toys first"),
    line: L("ألعاب وألوان جديدة في بريدك الإلكتروني.", "New toys and crayons in your inbox."),
  },
  about: {
    line: L("ألعاب بألوان مبهجة.", "Toys in bright colours."),
    alt: L("سلة مليئة بدمى كروشيه ملونة", "A basket of colourful crochet toys"),
    title: L("ألعاب ملونة ومختارة", "Colourful, chosen toys"),
    text: L(
      "ألعاب خشب وقطيفة وكروشيه، وبازل ومكعبات وألوان، مع الخامة والمقاس لكل منتج.\nتواصل معنا لأي سؤال عن ألعابنا.",
      "Wooden, plush and crochet toys, puzzles, blocks and crayons, with the material and size of each.\nContact us with any question about our toys.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Talk to us"),
    line: L("اسألنا عن أي لعبة أو أداة رسم.", "Ask us about any toy or craft supply."),
  },
  faq: {
    line: L("الألعاب والألوان والطلبات.", "Toys, crayons and orders."),
    items: [
      { question: L("هل يمكن إرسال اللعبة إلى عنوان آخر؟", "Can I send a toy to another address?"), answer: L("اكتب عنوان المستلم عند إتمام الطلب.", "Enter the recipient's address at checkout.") },
      { question: L("أين أجد خامة اللعبة ومقاسها؟", "Where do I find a toy's material and size?"), answer: L("الخامة والمقاس مكتوبان في صفحة كل منتج.", "Each product's page lists its material and size.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.slideRainbow, tall: PHOTOS.slideRainbow },
    slides: [PHOTOS.slidePawns, PHOTOS.slideMarbleRun],
    story: PHOTOS.playroom,
    about: PHOTOS.crochetBasket,
  },
};

export const DEMO = demoStore({
  name: L("فرفوش", "Farfoosh"),
  description: L("ألعاب وأدوات رسم بألوان مبهجة.", "Toys and crafts in bright colours."),
  categories: [
    ["wooden-toys", "ألعاب خشب", "Wooden toys", PHOTOS.catWooden],
    ["plush-toys", "دمى ودباديب", "Plush toys", PHOTOS.catPlush],
    ["puzzles-games", "بازل وألعاب ذكاء", "Puzzles & games", PHOTOS.catPuzzles],
    ["arts-crafts", "رسم وتلوين", "Arts & crafts", PHOTOS.catArts],
    ["building-blocks", "مكعبات وتركيب", "Building blocks", PHOTOS.catBlocks],
    ["baby-nursery", "الرضع", "Baby", PHOTOS.catNursery],
  ],
  products: [
    // Wooden toys
    ["elephant-family", "wooden-toys", "عائلة أفيال خشبية", "Wooden Elephant Family", P(6219057), 690, { rating: 4.9, sold90: 92 }],
    ["colour-tower", "wooden-toys", "برج تركيب ألوان وأشكال", "Colour and Shape Stacking Tower", P(33971311), 520, { rating: 4.8, sold90: 81 }],
    ["stacking-collection", "wooden-toys", "طقم ٣ ألعاب تركيب", "Stacking Toy Trio", P(33971335), 890, { compareAtPrice: 1050, rating: 4.7, sold90: 54 }],
    ["shape-sorter", "wooden-toys", "لعبة فرز الأشكال", "Wooden Shape Sorter", P(35579574), 460, { rating: 4.8, sold90: 63 }],
    ["circle-puzzle-board", "wooden-toys", "لوحة أشكال خشبية للصغار", "Toddler Shape Board", P(6692927), 390, { rating: 4.6, sold90: 38 }],
    ["train-cars", "wooden-toys", "عربات قطار خشبية", "Wooden Train Cars", P(4887202), 650, { rating: 4.7, sold90: 45 }],
    ["railway-bridge", "wooden-toys", "قطار بقضبان وجسر", "Railway Set with Bridge", P(15250000), 1850, { rating: 4.9, sold90: 27 }],
    ["xylophone-tractor", "wooden-toys", "إكسيليفون خشب مع جرار لعبة", "Wooden Xylophone with Toy Tractor", P(6743154), 690, { rating: 4.5, sold90: 49 }],
    // Plush toys
    ["blue-owl", "plush-toys", "بومة قطيفة زرقاء", "Blue Owl Plush", P(1364562), 380, { rating: 4.7, sold90: 58 }],
    ["orange-crochet-cat", "plush-toys", "قطة كروشيه برتقالية", "Orange Crochet Cat", P(38707397), 450, { rating: 4.9, sold90: 47 }],
    ["crochet-cat", "plush-toys", "قطة كروشيه بعقدة حمراء", "Crochet Cat with Red Bow", P(38718818), 450, { rating: 4.8, sold90: 33 }],
    ["striped-pup", "plush-toys", "جرو كروشيه مخطط", "Striped Crochet Pup", P(38718819), 420, { rating: 4.6, sold90: 29 }],
    ["crochet-sheep", "plush-toys", "خروف كروشيه", "Crochet Sheep", P(36779480), 480, { rating: 4.7, sold90: 24 }],
    ["pink-crochet-bear", "plush-toys", "دبدوب كروشيه وردي", "Pink Crochet Bear", P(36619687), 520, { rating: 4.8, sold90: 31 }],
    ["white-bear", "plush-toys", "دبدوب أبيض كبير", "Big White Bear", P(6771365), 690, { compareAtPrice: 790, rating: 4.6, sold90: 42 }],
    ["unicorn", "plush-toys", "حصان وحيد القرن من القطيفة", "Unicorn Plush", P(4887163), 560, { rating: 4.9, sold90: 55, inStock: false }],
    // Puzzles & games
    ["classic-cube", "puzzles-games", "مكعب ألغاز كلاسيكي", "Classic Puzzle Cube", P(19673918), 180, { rating: 4.7, sold90: 120 }],
    ["meeple-set", "puzzles-games", "قطع لعب خشب ملونة ٦٠ قطعة", "Wooden Game Pieces, 60 Pieces", P(6990406), 240, { rating: 4.8, sold90: 74 }],
    ["dice-pawns", "puzzles-games", "نرد وقطع لعب خشبية كبيرة", "Big Wooden Dice and Pawns", P(34695098), 220, { rating: 4.6, sold90: 51 }],
    ["shape-puzzle", "puzzles-games", "بازل أشكال خشبي للصغار", "Toddler Wooden Shape Puzzle", P(6692950), 390, { compareAtPrice: 450, rating: 4.7, sold90: 36 }],
    ["colour-puzzle", "puzzles-games", "بازل ألوان ٥٠٠ قطعة", "Colour Jigsaw, 500 Pieces", P(9227217), 340, { rating: 4.8, sold90: 28 }],
    ["games-set", "puzzles-games", "طقم ألعاب العائلة: نرد وأعواد", "Family Games Set: Dice and Pick-Up Sticks", P(5477844), 290, { rating: 4.6, sold90: 22 }],
    ["mixed-jigsaw", "puzzles-games", "بازل ألوان ١٠٠٠ قطعة", "Colour Jigsaw, 1,000 Pieces", P(5142463), 460, { rating: 4.7, sold90: 19 }],
    ["jigsaw-pile", "puzzles-games", "بازل أبيض وأسود", "Black and White Jigsaw", P(30708396), 380, { rating: 4.5, sold90: 14 }],
    // Arts & crafts
    ["four-pencils", "arts-crafts", "ألوان خشب جامبو ٤ ألوان", "Jumbo Pencils, 4 Colours", P(19658263), 95, { rating: 4.6, sold90: 88 }],
    ["rainbow-pencils", "arts-crafts", "ألوان خشب قوس قزح ١٢ لون", "Rainbow Pencils, 12 Colours", P(194098), 160, { rating: 4.8, sold90: 102 }],
    ["pencil-star", "arts-crafts", "ألوان خشب ٢٤ لون", "Coloured Pencils, 24 Colours", P(3907094), 240, { rating: 4.7, sold90: 67 }],
    ["wax-crayons", "arts-crafts", "ألوان شمع قوس قزح", "Rainbow Wax Crayons", P(8605023), 140, { rating: 4.6, sold90: 73 }],
    ["crayon-tray", "arts-crafts", "صينية ألوان شمع ٤٨ لون", "Crayon Tray, 48 Colours", P(8593813), 320, { rating: 4.8, sold90: 41 }],
    ["chunky-crayons", "arts-crafts", "ألوان شمع سميكة للصغار", "Chunky Toddler Crayons", P(9149206), 120, { rating: 4.7, sold90: 59 }],
    ["yellow-crayons", "arts-crafts", "ألوان شمع ١٠ ألوان", "Wax Crayons, 10 Colours", P(2078147), 110, { rating: 4.5, sold90: 46 }],
    ["pencil-bundle", "arts-crafts", "حزمة ألوان خشب ٣٦ لون", "Pencil Bundle, 36 Colours", P(6978729), 290, { compareAtPrice: 340, rating: 4.7, sold90: 32 }],
    // Building blocks
    ["brick-box", "building-blocks", "علبة مكعبات تركيب ٥٠٠ قطعة", "Building Bricks Box, 500 Pieces", P(4491701), 1450, { isFeatured: true, rating: 4.8, sold90: 39 }],
    ["stacking-cylinders", "building-blocks", "أسطوانات تركيب خشب ملونة", "Colourful Wooden Stacking Cylinders", P(6188056), 650, { isFeatured: true, rating: 4.7, sold90: 31 }],
    ["big-brick-mix", "building-blocks", "مكعبات كبيرة للصغار", "Big Bricks for Toddlers", P(4491711), 990, { isFeatured: true, rating: 4.9, sold90: 44 }],
    ["pastel-blocks", "building-blocks", "مكعبات خشب باستيل", "Pastel Wooden Blocks", P(6693303), 590, { isFeatured: true, rating: 4.6, sold90: 25 }],
    // Baby
    ["cloud-mobile", "baby-nursery", "معلقة سرير سحاب", "Cloud Crib Mobile", P(11116578), 690, { rating: 4.8, sold90: 22 }],
    ["bear-socks", "baby-nursery", "جوارب رضع بدبدوب، زوجان", "Bear Baby Socks, Two Pairs", P(14195487), 180, { rating: 4.6, sold90: 28 }],
    ["onesie-set", "baby-nursery", "٣ بودي قطن", "3 Cotton Bodysuits", P(17713240), 520, { isFeatured: true, rating: 4.9, sold90: 47 }],
    ["pink-baby-shoes", "baby-nursery", "حذاء رضع وردي", "Pink Baby Shoes", P(792797), 380, { rating: 4.7, sold90: 19 }],
  ],
});
