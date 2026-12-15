/**
 * Toot's demo store and its own content (`kids-luxe` with no niche pack): the
 * tree template's calm toy boutique and catalogue, unchanged.
 *
 * Photos and video: Pexels, checked by eye for the tree template
 * (2026-10-28): toys, art supplies and nurseries only, no people or hands, no
 * readable brand logos; no new photo. Video: wooden toys on a shelf
 * (3676819), its poster the hero photo; story: wooden shelves of toys
 * (8923987); about: a calm play corner (8923952); tiles and products as
 * before.
 *
 * Gone with the tree template: the material claims (beech wood,
 * water-based paints, organic cotton, "no loud noises"), the age lines (a
 * template makes no age claim for a toy), the play tips by age and the shop's
 * address, opening hours and phone.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  heroPoster: pexelsVideoPoster(3676819),
  shelves: pexels(8923987, 1200),
  playCorner: pexels(8923952, 1200),
  // Category cells.
  catWooden: pexels(3661197, 1200),
  catPlush: pexels(7298152, 1200),
  catPuzzles: pexels(6114955, 1200),
  catArts: pexels(18142322, 1200),
  catBlocks: pexels(31061847, 1200),
  catNursery: pexels(7491421, 1200),
};

/** Toot's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ألعاب خشب ودمى وبازل وأدوات رسم", "Wooden toys, soft toys, puzzles and art supplies"),
    L("الخامة والمقاس لكل منتج", "Material and size for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ألعاب خشب ودمى وبازل وأدوات رسم.", "Wooden toys, soft toys, puzzles and art supplies.") },
  hero: {
    alt: L("ألعاب خشبية على رف هادئ", "Wooden toys on a quiet shelf"),
    eyebrow: L("ألعاب هادئة", "Calm toys"),
    title: L("ألعاب خشب ودمى وبازل", "Wooden toys, soft toys and puzzles"),
    line: L(
      "ألعاب خشبية ودمى قماش وبازل وألوان للرسم، مع تفاصيل كل منتج.",
      "Wooden toys, fabric soft toys, puzzles and art supplies, with every product's details.",
    ),
    cta: L("تسوّق الألعاب", "Shop toys"),
  },
  categories: { title: L("تسوّق حسب نوع اللعب", "Shop by kind of play") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الألعاب التي يختارها العملاء أكثر.", "The toys customers pick most.") } },
  story: {
    alt: L("رفوف خشبية عليها ألعاب مرتبة", "Wooden shelves of neatly arranged toys"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("ألعاب هادئة ومختارة", "Calm, chosen toys"),
    text: L(
      "ألعاب خشبية ودمى وبازل وأدوات رسم مرتبة حسب نوع اللعب، مع صور وتفاصيل واضحة.",
      "Wooden toys, soft toys, puzzles and art supplies sorted by kind of play, with clear photos and details.",
    ),
    cta: L("من نحن", "About us"),
  },
  features: {
    title: L("تفاصيل كل منتج", "Every product's details"),
    items: [
      { title: L("الخامة", "Material"), line: L("خشب أو قماش أو ورق، مكتوبة بوضوح.", "Wood, fabric or paper, clearly listed.") },
      { title: L("المقاس", "Size"), line: L("أبعاد كل لعبة وعدد قطعها.", "Each toy's size and piece count.") },
      { title: L("الصور", "Photos"), line: L("صور من أكثر من زاوية.", "Photos from several angles.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن لعبة.", "Contact us with any question about a toy.") },
    ],
  },
  newsletter: {
    title: L("اشترك في نشرتنا البريدية", "Join our newsletter"),
    line: L("ألعاب جديدة وأفكار للعب.", "New toys and play ideas."),
  },
  about: {
    line: L("ألعاب خشب ودمى وبازل وأدوات رسم.", "Wooden toys, soft toys, puzzles and art supplies."),
    alt: L("ركن لعب هادئ بألعاب خشبية", "A calm play corner of wooden toys"),
    title: L("ألعاب مختارة بعناية", "Toys chosen with care"),
    text: L(
      "نختار ألعاب خشب ودمى وبازل وأدوات رسم، ونكتب الخامة والمقاس لكل منتج.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose wooden toys, soft toys, puzzles and art supplies, and list each product's material and size.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي لعبة أو طلب.", "Ask us about any toy or order."),
  },
  faq: {
    line: L("الخامات والمقاسات والطلبات.", "Materials, sizes and orders."),
    items: [
      { question: L("أين أجد خامة اللعبة ومقاسها؟", "Where do I find a toy's material and size?"), answer: L("الخامة والمقاس مكتوبان في صفحة كل منتج.", "Each product's page lists its material and size.") },
      { question: L("ماذا أفعل إذا كانت قطعة ناقصة؟", "What if a piece is missing?"), answer: L("تواصل معنا باسم المنتج وصورة له، وراجع صفحة سياسات المتجر.", "Contact us with the product's name and a photo, and see the store's policy page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster },
    story: PHOTOS.shelves,
    about: PHOTOS.playCorner,
  },
};

export const DEMO = demoStore({
  name: L("توت", "Toot"),
  description: L("ألعاب خشب ودمى وبازل وأدوات رسم.", "Wooden toys, soft toys, puzzles and art supplies."),
  categories: [
    ["wooden-toys", "ألعاب خشب", "Wooden toys", PHOTOS.catWooden],
    ["plush-toys", "دمى ودباديب", "Soft toys", PHOTOS.catPlush],
    ["puzzles-games", "بازل وألعاب ذكاء", "Puzzles & games", PHOTOS.catPuzzles],
    ["arts-crafts", "رسم وتلوين", "Arts & crafts", PHOTOS.catArts],
    ["building-blocks", "مكعبات وتركيب", "Building blocks", PHOTOS.catBlocks],
    ["baby-nursery", "غرفة الرضيع", "Baby & nursery", PHOTOS.catNursery],
  ],
  products: [
    // Wooden toys
    ["safari-trio", "wooden-toys", "طقم حيوانات سفاري خشب", "Wooden Safari Trio", P(3661222), 890, { isFeatured: true, rating: 4.9, sold90: 74 }],
    ["birthday-train", "wooden-toys", "قطار عيد ميلاد خشبي بحوامل شموع", "Wooden Birthday Train with Candle Holders", P(32720286), 950, { rating: 4.8, sold90: 52 }],
    ["whale-octopus", "wooden-toys", "حوت وأخطبوط خشب ملون", "Whale and Octopus Set", P(3663056), 720, { rating: 4.7, sold90: 38 }],
    ["rocking-horse", "wooden-toys", "حصان هزاز خشبي كلاسيكي", "Classic Wooden Rocking Horse", P(19612921), 3450, { rating: 4.9, sold90: 21 }],
    ["pull-along-mouse", "wooden-toys", "فأر خشبي بعجلات للسحب", "Wooden Pull-Along Mouse", P(7663985), 520, { compareAtPrice: 620, rating: 4.8, sold90: 33 }],
    ["ring-stacker", "wooden-toys", "حلقات تركيب خشبية بألوان هادئة", "Wooden Ring Stacker", P(9271757), 450, { rating: 4.7, sold90: 47 }],
    ["rainbow-xylophone", "wooden-toys", "إكسيليفون قوس قزح", "Rainbow Xylophone", P(6743164), 640, { rating: 4.6, sold90: 29 }],
    ["bead-abacus", "wooden-toys", "عدّاد خرز خشب", "Wooden Bead Abacus", P(8923958), 760, { rating: 4.8, sold90: 24 }],
    // Soft toys
    ["cream-teddy", "plush-toys", "دبدوب كريمي بفيونكة", "Cream Teddy Bear", P(6792048), 690, { isFeatured: true, rating: 4.9, sold90: 66 }],
    ["white-bear", "plush-toys", "دبدوب أبيض ناعم", "Soft White Bear", P(10581600), 590, { rating: 4.7, sold90: 41 }],
    ["linen-bunny", "plush-toys", "دمية أرنب كتان بفستان منقط", "Linen Bunny Doll", P(19314757), 820, { rating: 5, sold90: 35 }],
    ["knitted-bunny", "plush-toys", "أرنب تريكو يدوي", "Hand-Knitted Bunny", P(5581171), 750, { rating: 4.8, sold90: 18, inStock: false }],
    ["grey-elephant", "plush-toys", "فيل قطيفة رمادي", "Grey Elephant Plush", P(14495298), 540, { rating: 4.6, sold90: 27 }],
    ["grey-mouse", "plush-toys", "فأر قطيفة رمادي", "Grey Mouse Plush", P(5895046), 420, { rating: 4.5, sold90: 22 }],
    ["white-rabbit", "plush-toys", "أرنب أبيض صغير", "Little White Rabbit", P(6017186), 480, { compareAtPrice: 560, rating: 4.7, sold90: 30 }],
    ["ballerina-bunny", "plush-toys", "دمية أرنب باليرينا", "Ballerina Bunny Doll", P(4886921), 870, { rating: 4.8, sold90: 20 }],
    // Puzzles & games
    ["wooden-jigsaw", "puzzles-games", "بازل خشب ١٠٠ قطعة", "Wooden Jigsaw, 100 Pieces", P(3852577), 560, { rating: 4.7, sold90: 34 }],
    ["puzzle-board", "puzzles-games", "لوحة بازل خشب كبيرة", "Large Wooden Puzzle Board", P(6275821), 480, { rating: 4.6, sold90: 21 }],
    ["ivory-chess", "puzzles-games", "شطرنج عاجي للمبتدئين", "Ivory Chess Set for Beginners", P(30182768), 1250, { rating: 4.9, sold90: 16 }],
    ["ivory-dominoes", "puzzles-games", "دومينو عاجي في علبة", "Ivory Domino Set", P(8102734), 650, { rating: 4.8, sold90: 25 }],
    ["classic-dominoes", "puzzles-games", "دومينو كلاسيكي", "Classic Dominoes", P(10622582), 390, { rating: 4.5, sold90: 31 }],
    ["walnut-dominoes", "puzzles-games", "دومينو خشب جوز", "Walnut Wooden Dominoes", P(38977743), 720, { compareAtPrice: 850, rating: 4.8, sold90: 19 }],
    ["blank-jigsaw", "puzzles-games", "بازل أبيض تلوّنه بنفسك", "Blank Colour-Your-Own Jigsaw", P(17770333), 290, { rating: 4.4, sold90: 28 }],
    ["domino-blocks", "puzzles-games", "قطع دومينو خشب للرص", "Wooden Domino Run Blocks", P(353641), 540, { rating: 4.6, sold90: 14 }],
    // Arts & crafts
    ["purple-pencils", "arts-crafts", "ألوان خشب درجات البنفسجي", "Purple Pencil Set", P(4519779), 260, { rating: 4.7, sold90: 44 }],
    ["pastel-pencils", "arts-crafts", "ألوان خشب باستيل ٢٤ لون", "Pastel Pencils, 24 Colours", P(9282312), 380, { isFeatured: true, rating: 4.9, sold90: 58 }],
    ["oil-pastels", "arts-crafts", "ألوان باستيل زيت", "Oil Pastel Set", P(2237106), 290, { rating: 4.6, sold90: 26 }],
    ["sharpened-pencils", "arts-crafts", "علبة ألوان خشب مبرية", "Coloured Pencil Tin", P(7054405), 320, { rating: 4.7, sold90: 37 }],
    ["watercolour-palette", "arts-crafts", "لوحة ألوان مائية", "Watercolour Palette", P(1576210), 450, { rating: 4.8, sold90: 29 }],
    ["watercolour-tray", "arts-crafts", "علبة ألوان مائية ١٢ لون", "Watercolour Tray, 12 Colours", P(31251949), 390, { rating: 4.5, sold90: 23 }],
    ["artist-brushes", "arts-crafts", "طقم فرش رسم للأطفال", "Kids’ Artist Brush Set", P(7257019), 240, { rating: 4.6, sold90: 32 }],
    ["brush-holder", "arts-crafts", "فرش رسم مع حامل", "Brush Set with Holder", P(38807889), 340, { rating: 4.5, sold90: 12 }],
    // Building blocks
    ["pastel-cubes", "building-blocks", "مكعبات خشب باستيل", "Pastel Wooden Cubes", P(6693300), 680, { rating: 4.8, sold90: 27 }],
    ["natural-shapes", "building-blocks", "أشكال خشب طبيعي", "Natural Wooden Shapes", P(7318130), 590, { rating: 4.7, sold90: 19 }],
    ["natural-blocks", "building-blocks", "مكعبات زان طبيعي ٥٠ قطعة", "Natural Beech Blocks, 50 Pieces", P(31061859), 1150, { rating: 4.9, sold90: 22 }],
    ["builder-planks", "building-blocks", "ألواح بناء خشب ١٠٠ قطعة", "Wooden Builder Planks, 100 Pieces", P(31061860), 1450, { rating: 4.8, sold90: 15 }],
    // Baby & nursery
    ["crib-mobile", "baby-nursery", "معلقة سرير خشب بنجوم", "Wooden Star Crib Mobile", P(11369154), 980, { rating: 4.9, sold90: 18 }],
    ["teddy-mobile", "baby-nursery", "معلقة سرير بدباديب", "Teddy Bear Crib Mobile", P(36276498), 1150, { rating: 4.7, sold90: 12 }],
    ["moses-basket", "baby-nursery", "سلة نوم للرضيع", "Baby Moses Basket", P(12056684), 3200, { rating: 4.8, sold90: 9 }],
    ["elephant-blanket", "baby-nursery", "بطانية سرير بأفيال", "Elephant Crib Blanket", P(4964488), 850, { rating: 4.6, sold90: 21 }],
  ],
});
