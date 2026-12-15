/**
 * Hodn's demo store and its own content (`kids-warm`, no niche pack: the pet
 * accessories niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v3), with two changes: no ratings
 * and no previous prices (a template shows no invented figures and no
 * offers), and the most ordered toy leads the list, so the newest product is
 * also one the home's best-sellers grid shows. `sold90` only orders the best
 * sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-28):
 * toys, art supplies and nurseries only, no people or hands, no readable brand
 * logos, none used twice. Hero 30141711 (a teddy bear in an iron bed); the
 * story's nursery 4682141; the about page's baby room 8031964. No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the toys, no safety, age or delivery promises. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  hero: pexels(30141711, 1920),
  nursery: pexels(4682141, 1200),
  babyRoom: pexels(8031964, 1200),
  catWooden: pexels(14739171, 1200),
  catPlush: pexels(31378103, 1200),
  catPuzzles: pexels(13427933, 1200),
  catArts: pexels(11013402, 1200),
  catBlocks: pexels(31061858, 1200),
  catNursery: pexels(7937988, 1200),
};

/** Hodn's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("دباديب وألعاب خشب وألوان", "Teddy bears, wooden toys and paints"),
    L("صور وتفاصيل لكل لعبة", "Photos and details for every toy"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("دبدوب في سرير حديدي قديم بين اللبلاب", "A teddy bear in an old iron bed among ivy"),
    eyebrow: L("مجموعة الشتاء", "The winter edit"),
    title: L("دباديب وألعاب خشب", "Teddy bears and wooden toys"),
    line: L("دباديب قطيفة وقطارات خشبية وألوان مائية.", "Plush bears, wooden trains and watercolours."),
    cta: L("تسوّق الألعاب", "Shop toys"),
    cta2: L("حكايتنا", "Our story"),
  },
  categories: { title: L("قسم لكل نوع من اللعب", "A corner for every kind of play") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("الألعاب الأكثر طلبًا في المتجر.", "The shop’s most ordered toys.") },
  },
  trust: [
    { title: L("صور لكل لعبة", "Photos of every toy"), line: L("من أكثر من زاوية في صفحتها.", "From more than one side, on its page.") },
    { title: L("تفاصيل واضحة", "Clear details"), line: L("المقاس والخامة في صفحة كل لعبة.", "Size and material on every toy’s page.") },
    { title: L("ألعاب للهدايا", "Toys for gifts"), line: L("اكتب ملاحظتك عند إتمام الطلب.", "Add a note when you check out.") },
    { title: L("اسألنا", "Ask us"), line: L("تواصل معنا لأي سؤال عن لعبة.", "Contact us with any question about a toy.") },
  ],
  story: {
    alt: L("غرفة رضيع واسعة بسرير أبيض وطاولة صغيرة", "A roomy nursery with a white crib and a little table"),
    eyebrow: L("من داخل المتجر", "Inside the shop"),
    title: L("ألعاب مختارة بعناية", "Carefully chosen toys"),
    text: L(
      "دباديب وألعاب خشب ومكعبات وألوان، لكل منها صور وتفاصيل.",
      "Teddy bears, wooden toys, blocks and paints, each with photos and details.",
    ),
    cta: L("اقرأ حكايتنا", "Read our story"),
  },
  newsletter: {
    title: L("اشترك في نشرتنا البريدية", "Join our newsletter"),
    line: L("أخبار الألعاب الجديدة وأفكار بسيطة للعب.", "News of new toys and simple play ideas."),
  },
  footer: { line: L("دباديب وألعاب خشب وألوان.", "Teddy bears, wooden toys and paints.") },
  about: {
    line: L("دباديب وألعاب خشب وألوان.", "Teddy bears, wooden toys and paints."),
    alt: L("غرفة رضيع مضيئة وهادئة", "A bright, quiet baby room"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("ألعاب بلمسة دافئة", "Toys with a warm touch"),
    text: L(
      "دباديب قطيفة وألعاب خشب وألعاب للعائلة وأدوات رسم، مختارة بعناية.\nتواصل معنا لأي سؤال عن ألعابنا.",
      "Plush bears, wooden toys, family games and art supplies, chosen with care.\nContact us with any question about our toys.",
    ),
    more: L("تواصل معنا لأي سؤال عن ألعابنا.", "Contact us with any question about our toys."),
    cta: L("تسوّق المفضّل", "Shop favourites"),
  },
  contact: {
    title: L("تبحث عن هدية؟ اسألنا", "Looking for a gift? Ask us"),
    line: L("تواصل معنا لأي سؤال عن لعبة أو طلب.", "Contact us with any question about a toy or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("الهدايا والألعاب والطلبات.", "Gifts, toys and orders."),
    question: L("هل يمكنني إضافة ملاحظة على الطلب؟", "Can I add a note to my order?"),
    answer: L("نعم، اكتب ملاحظتك في خانة ملاحظات الطلب عند إتمامه.", "Yes, write it in the order notes at checkout."),
    items: [
      { question: L("هل يمكنني إضافة ملاحظة على الطلب؟", "Can I add a note to my order?"), answer: L("نعم، اكتب ملاحظتك في خانة ملاحظات الطلب عند إتمامه.", "Yes, write it in the order notes at checkout.") },
      { question: L("أين أجد مقاس اللعبة وخامتها؟", "Where do I find a toy’s size and material?"), answer: L("في صفحة كل لعبة.", "On every toy’s page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع لعبة؟", "Can I return a toy?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.hero, tall: PHOTOS.hero },
    story: PHOTOS.nursery,
    about: PHOTOS.babyRoom,
  },
};

const catalogue = demoStore({
  name: L("حُضن", "Hodn"),
  description: L("دباديب وألعاب خشب وألوان.", "Teddy bears, wooden toys and paints."),
  categories: [
    ["wooden-toys", "ألعاب خشب", "Wooden toys", PHOTOS.catWooden],
    ["plush-toys", "دباديب", "Teddy bears", PHOTOS.catPlush],
    ["puzzles-games", "ألعاب العائلة", "Games", PHOTOS.catPuzzles],
    ["arts-crafts", "رسم وتلوين", "Arts & crafts", PHOTOS.catArts],
    ["building-blocks", "مكعبات وتركيب", "Blocks", PHOTOS.catBlocks],
    ["baby-nursery", "الرضع", "Baby", PHOTOS.catNursery],
  ],
  products: [
    // The most ordered toy first: the newest is also a best seller (see the header).
    ["pencil-ramp", "arts-crafts", "ألوان خشب ١٢ لون", "Coloured Pencils, 12 Colours", P(7986301), 150, { sold90: 62 }],
    // Wooden toys
    ["pastel-train", "wooden-toys", "قطار خشبي بألوان الباستيل", "Pastel Wooden Train", P(32720288), 780, { sold90: 58 }],
    ["block-box", "wooden-toys", "صندوق مكعبات خشب ملونة", "Box of Coloured Wooden Blocks", P(6692949), 950, { sold90: 41 }],
    ["felt-rocking-horse", "wooden-toys", "حصان هزاز صغير بلباد", "Little Felt Rocking Horse", P(35006806), 690, { sold90: 26, inStock: false }],
    ["wooden-jeeps", "wooden-toys", "طقم سيارات جيب خشبية", "Wooden Jeep Set", P(5433851), 1350, { sold90: 22 }],
    ["vintage-car", "wooden-toys", "سيارة خشبية كلاسيكية", "Vintage Wooden Car", P(32111145), 620, { sold90: 31 }],
    ["rocking-horse", "wooden-toys", "حصان هزاز خشب", "Wooden Rocking Horse", P(4090991), 2850, { sold90: 14 }],
    ["elephant-puzzle", "wooden-toys", "بازل فيل خشب", "Wooden Elephant Puzzle", P(4309153), 340, { sold90: 37 }],
    ["car-and-peg", "wooden-toys", "سيارتان خشبيتان ودمية خشبية", "Wooden Cars and Peg Doll", P(6865340), 420, { sold90: 29 }],
    // Teddy bears
    ["brown-teddy", "plush-toys", "دبدوب بني بتيشيرت", "Brown Teddy in a T-Shirt", P(5786757), 590, { sold90: 52 }],
    ["honey-bear", "plush-toys", "دبدوب عسلي كبير", "Big Honey Bear", P(5802595), 890, { sold90: 44 }],
    ["bandana-teddy", "plush-toys", "دبدوب بمنديل مربعات", "Bandana Teddy", P(15130371), 520, { sold90: 61 }],
    ["ribbon-teddy", "plush-toys", "دبدوب بفيونكة", "Ribbon Teddy", P(7436118), 650, { sold90: 35 }],
    ["cuddle-bear", "plush-toys", "دبدوب حضن كريمي", "Cream Cuddle Bear", P(2815377), 720, { sold90: 39 }],
    ["sand-teddy", "plush-toys", "دبدوب رملي صغير", "Little Sand Teddy", P(19849143), 420, { sold90: 27 }],
    ["garden-bear", "plush-toys", "دبدوب الحديقة", "Garden Bear", P(113559), 480, { sold90: 18 }],
    ["grey-bear", "plush-toys", "دبدوب رمادي ناعم", "Soft Grey Bear", P(8126678), 560, { sold90: 24 }],
    // Family games
    ["walnut-dominoes", "puzzles-games", "دومينو خشب جوز", "Walnut Dominoes", P(38977737), 690, { sold90: 33 }],
    ["ludo-pawns", "puzzles-games", "قطع لودو ملونة", "Colourful Ludo Pawns", P(792051), 260, { sold90: 21 }],
    ["wooden-bishop", "puzzles-games", "شطرنج خشب منحوت", "Carved Wooden Chess Set", P(19327149), 1450, { sold90: 12 }],
    ["chess-set", "puzzles-games", "شطرنج خشبي للعائلة", "Family Wooden Chess Set", P(16256893), 1150, { sold90: 17 }],
    ["classic-dominoes", "puzzles-games", "دومينو كلاسيكي أسود", "Classic Black Dominoes", P(1393972), 320, { sold90: 38 }],
    ["yellow-jigsaw", "puzzles-games", "بازل أبيض ٢٠٠ قطعة", "White Jigsaw, 200 Pieces", P(4124718), 260, { sold90: 25 }],
    ["first-shape-puzzle", "puzzles-games", "أول بازل أشكال خشب", "First Wooden Shape Puzzle", P(6692956), 320, { sold90: 30 }],
    ["dice-board-game", "puzzles-games", "لعبة السلم والثعبان بالنرد", "Snakes and Ladders Dice Game", P(278918), 290, { sold90: 42 }],
    // Arts & crafts
    ["pencil-tips", "arts-crafts", "ألوان خشب ٣٦ لون", "Coloured Pencils, 36 Colours", P(10753540), 340, { sold90: 47 }],
    ["pencil-cup", "arts-crafts", "كوب ألوان خشبية", "Pencil Cup Set", P(12204014), 280, { sold90: 34 }],
    ["pastel-pencil-cup", "arts-crafts", "ألوان خشب باستيل ١٢ لون", "Pastel Pencils, 12 Colours", P(6952419), 190, { sold90: 56 }],
    ["watercolour-set", "arts-crafts", "علبة ألوان مائية بفرشة", "Watercolour Box with Brush", P(19196316), 390, { sold90: 28 }],
    ["watercolour-pad", "arts-crafts", "ألوان مائية مع كراسة رسم", "Watercolours with Sketch Pad", P(13600524), 450, { sold90: 23 }],
    ["travel-paint-box", "arts-crafts", "علبة ألوان مائية للسفر", "Travel Paint Box", P(14628036), 520, { sold90: 15 }],
    ["painted-tray", "arts-crafts", "لوحة ألوان مائية ٢٤ لونًا", "Watercolour Palette, 24 Colours", P(34334768), 480, { sold90: 19 }],
    // Building blocks
    ["pink-brick-pack", "building-blocks", "مكعبات كبيرة وردية", "Big Pink Bricks", P(7123024), 650, { isFeatured: true, sold90: 21 }],
    ["builder-tray", "building-blocks", "صينية مكعبات بناء بألوان الأرض", "Earth-Tone Builder Tray", P(9218692), 1150, { isFeatured: true, sold90: 17 }],
    ["stacking-towers", "building-blocks", "طقم أبراج تركيب خشب", "Wooden Stacking Towers Set", P(8923962), 1250, { isFeatured: true, sold90: 26 }],
    ["pastel-blocks", "building-blocks", "مكعبات خشب باستيل", "Pastel Wooden Blocks", P(6693315), 560, { isFeatured: true, sold90: 12 }],
    // Baby
    ["knit-booties", "baby-nursery", "حذاء تريكو أبيض للرضع", "White Knit Booties", P(39462003), 290, { isFeatured: true, sold90: 33 }],
    ["knit-set", "baby-nursery", "طقم تريكو للرضع بقبعتين ودبدوب", "Baby Knit Set with Two Hats and a Bear", P(5881236), 690, { isFeatured: true, sold90: 27 }],
    ["collar-dresses", "baby-nursery", "فستان للرضيعة بياقة دانتيل", "Baby Dress with Lace Collar", P(32234111), 590, { sold90: 22 }],
    ["teddy-booties", "baby-nursery", "حذاء تريكو للرضع بدبدوب", "Teddy Knit Booties", P(37240170), 320, { sold90: 18 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
