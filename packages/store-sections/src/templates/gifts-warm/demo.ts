/**
 * Sabat's demo store and its own content (`gifts-warm` with no niche pack):
 * the tree template's gift and craft shop and catalogue, with the most
 * ordered piece moved first (the theme's main grid shows the best sellers, and
 * the newest product must be one of them).
 *
 * Photos: Pexels, checked by eye for the tree template (2026-10-28): kraft
 * wrapping, candles, stoneware, soap, baskets, leather and wood only; no
 * people or hands, no stamps, labels or logos; no new photo. Hero: soy
 * candles with star anise (6755745); story: a candle with daisies and matches
 * (8238252); sign-up: dried bouquets (22484952); about: two baskets on a
 * wooden shelf (10117739); tiles and products as before.
 *
 * Gone with the tree template: the workshop claims ("from our workshop",
 * "made by hand", "each piece looks a little different"), the market-day
 * launch strip, the shop's address, opening hours and phone, and the
 * newsletter's store name.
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
  heroWide: pexels(6755745, 1920),
  heroTall: pexels(6755745, 900),
  story: pexels(8238252, 1200),
  bouquets: pexels(22484952, 1200),
  aboutPage: pexels(10117739, 1200),
  // Category cards.
  catCandles: pexels(34443051, 1200),
  catCeramics: pexels(29286721, 1200),
  catGiftBoxes: pexels(35115586, 1200),
  catSoap: pexels(7777106, 1200),
  catWeaving: pexels(15301857, 1200),
  catLeather: pexels(21326994, 1200),
  catWood: pexels(6569304, 1200),
};

/** Sabat's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شموع وصابون وخزف وسلال", "Candles, soap, pottery and baskets"),
    L("صور وتفاصيل لكل قطعة", "Photos and details for every piece"),
    L("علب وأكياس كرافت للهدايا", "Kraft boxes and bags for gifts"),
  ],
  footer: { line: L("شموع وصابون وخزف وسلال وعلب للهدايا.", "Candles, soap, pottery, baskets and gift boxes.") },
  hero: {
    alt: L("شموع في أوعية زجاجية مع ينسون نجمي", "Candles in glass jars with star anise"),
    eyebrow: L("مشغولات وهدايا", "Crafts and gifts"),
    title: L("هدايا من الشمع والخزف والخوص", "Gifts in wax, clay and wicker"),
    line: L(
      "شموع وصابون وخزف وسلال خوص، مع علب وأكياس كرافت للتغليف.",
      "Candles, soap, pottery and wicker baskets, with kraft boxes and bags for wrapping.",
    ),
    cta: L("تسوّق الهدايا", "Shop gifts"),
  },
  categories: { title: L("الأقسام", "Categories") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("القطع التي يختارها العملاء أكثر.", "The pieces customers pick most.") } },
  story: {
    alt: L("شمعة في كوب زجاج بجانب بابونج وكبريت", "A glass candle beside chamomile and matches"),
    eyebrow: L("التشكيلة", "The range"),
    title: L("مشغولات بتفاصيل واضحة", "Crafts with clear details"),
    text: L(
      "فخار وسلال خوص وشموع وصابون وقطع من الجلد والخشب، ولكل قطعة صور ومقاسات في صفحتها.",
      "Pottery, wicker baskets, candles, soap, leather and wood, each with photos and sizes on its page.",
    ),
    cta: L("من نحن", "About us"),
  },
  features: {
    title: L("في صفحة كل قطعة", "On every piece's page"),
    items: [
      { title: L("الخامة", "Material"), line: L("شمع أو خزف أو خوص أو جلد، مكتوبة بوضوح.", "Wax, clay, wicker or leather, clearly listed.") },
      { title: L("المقاس", "Size"), line: L("أبعاد كل قطعة في صفحتها.", "Each piece's page lists its size.") },
      { title: L("الصور", "Photos"), line: L("صور القطعة من أكثر من زاوية.", "Photos of the piece from several angles.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن قطعة.", "Contact us with any question about a piece.") },
    ],
  },
  banner: { alt: L("باقات ورد مجفف ملفوفة بالورق", "Dried flower bouquets wrapped in paper") },
  newsletter: {
    title: L("اعرف القطع الجديدة أولًا", "Hear about new pieces first"),
    line: L("نراسلك عند وصول شموع وخزف وسلال جديدة.", "We write when new candles, pottery and baskets arrive."),
  },
  about: {
    line: L("مشغولات وهدايا مختارة.", "Chosen crafts and gifts."),
    alt: L("سلتا خوص على رف خشبي", "Two woven baskets on a wooden shelf"),
    title: L("مشغولات نختارها بعناية", "Crafts we choose with care"),
    text: L(
      "نختار شموعًا وخزفًا وصابونًا وسلالًا وقطعًا من الجلد والخشب، ونعرض لكل قطعة صورًا وتفاصيل واضحة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose candles, pottery, soap, baskets, leather and wood, with clear photos and details for every piece.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو هدية.", "Ask us about any piece or gift."),
  },
  faq: {
    line: L("القطع والخامات والطلبات.", "Pieces, materials and orders."),
    items: [
      { question: L("أين أجد خامة القطعة ومقاسها؟", "Where do I find a piece's material and size?"), answer: L("الخامة والمقاس مكتوبان في صفحة كل قطعة.", "Each piece's page lists its material and size.") },
      { question: L("هل يمكنني إرسال هدية إلى عنوان آخر؟", "Can I send a gift to another address?"), answer: L("اكتب عنوان المستلم عند إتمام الطلب.", "Enter the recipient's address at checkout.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.heroWide, tall: PHOTOS.heroTall },
    story: PHOTOS.story,
    banner: PHOTOS.bouquets,
    about: PHOTOS.aboutPage,
  },
};

export const DEMO = demoStore({
  name: L("سَبَت", "Sabat"),
  description: L("هدايا ومشغولات مختارة.", "Chosen gifts and crafts."),
  categories: [
    ["candles", "الشموع", "Candles", PHOTOS.catCandles],
    ["ceramics", "الخزف والفخار", "Pottery", PHOTOS.catCeramics],
    ["gift-boxes", "التغليف والعلب", "Gift wrap", PHOTOS.catGiftBoxes],
    ["soap-bath", "الصابون والحمّام", "Soap & bath", PHOTOS.catSoap],
    ["weaving-baskets", "سلال الخوص", "Baskets", PHOTOS.catWeaving],
    ["leather-goods", "الجلد", "Leather", PHOTOS.catLeather],
    ["wood-botanicals", "أدوات الخشب", "Woodware", PHOTOS.catWood],
  ],
  products: [
    // The most ordered piece first: the newest product is one the home's best-sellers grid shows.
    ["plain-kraft-box", "gift-boxes", "علبة كرافت بغطاء", "Plain Kraft Box", P(8015467), 60, { rating: 4.5, sold90: 83 }],
    // Candles
    ["anise-tray-candles", "candles", "شموع صويا على صينية خشب", "Soy Candles on a Wooden Tray", P(6755749), 560, { isFeatured: true, rating: 4.9, sold90: 68 }],
    ["amber-twine-candle", "candles", "شمعة عنبري مع خيط دوبارة", "Amber Candle with Twine", P(8789742), 340, { rating: 4.7, sold90: 42 }],
    ["beeswax-honeycomb-pillars", "candles", "شموع من شمع النحل بنقش الشهد", "Beeswax Honeycomb Pillars", P(34806970), 480, { compareAtPrice: 540, rating: 4.8, sold90: 37 }],
    ["ivory-pillar-pair", "candles", "شمعتان بلون عاجي", "Ivory Pillar Pair", P(11065761), 290, { rating: 4.6, sold90: 31 }],
    ["ribbed-glass-tealight", "candles", "شمعة في كوب زجاج مضلع", "Ribbed Glass Tealight", P(6255814), 180, { rating: 4.7, sold90: 55 }],
    ["concrete-cup-candle", "candles", "شمعة في كوب أسمنت", "Concrete Cup Candle", P(8251557), 390, { rating: 4.5, sold90: 22 }],
    ["linen-glass-candle", "candles", "شمعة بيضاء في كوب زجاجي", "Linen Glass Candle", P(6311976), 420, { rating: 4.8, sold90: 28 }],
    ["chalk-pillar-candle", "candles", "شمعة عمود بيضاء", "Chalk Pillar Candle", P(8217514), 260, { rating: 4.4, sold90: 14, inStock: false }],
    // Pottery
    ["stoneware-mug-pair", "ceramics", "كوبان من الخزف الحجري", "Stoneware Mug Pair", P(6312194), 520, { isFeatured: true, rating: 4.9, sold90: 49 }],
    ["cocoa-glazed-mug", "ceramics", "كوب بني مزجج", "Cocoa Glazed Mug", P(31046284), 240, { rating: 4.7, sold90: 38 }],
    ["nesting-bowls-plate", "ceramics", "أوعية متداخلة وطبق", "Nesting Bowls and Plate", P(6739690), 690, { rating: 4.8, sold90: 26 }],
    ["speckled-bowl-set", "ceramics", "وعاء أبيض منقط مع أطباق", "Speckled Bowl Set", P(8251788), 590, { rating: 4.6, sold90: 21 }],
    ["two-tone-serving-bowl", "ceramics", "وعاء تقديم بلونين", "Two-Tone Serving Bowl", P(11065506), 380, { rating: 4.7, sold90: 24 }],
    ["blush-cup-set", "ceramics", "طقم وعاء وفنجان وردي", "Blush Bowl and Cup Set", P(7674572), 460, { compareAtPrice: 520, rating: 4.8, sold90: 33 }],
    ["marbled-bowls", "ceramics", "أوعية فخار رخامية", "Marbled Clay Bowls", P(6739219), 640, { rating: 4.6, sold90: 18 }],
    ["tunis-clay-bowls", "ceramics", "أوعية فخار", "Clay Bowls", P(32212371), 750, { rating: 4.9, sold90: 29 }],
    // Gift wrap
    ["pine-twine-parcel", "gift-boxes", "طرد كرافت بخيط وصنوبر", "Pine and Twine Parcel", P(1693650), 150, { rating: 4.8, sold90: 61 }],
    ["berry-wrapped-gift", "gift-boxes", "هدية بورق بني وتوت", "Berry Wrapped Gift", P(3298036), 180, { rating: 4.7, sold90: 44 }],
    ["chrysanthemum-gift", "gift-boxes", "علبة كرافت بزهور الأقحوان", "Chrysanthemum Gift Box", P(17191388), 290, { isFeatured: true, rating: 4.9, sold90: 39 }],
    ["tissue-kraft-bag", "gift-boxes", "حقيبة كرافت بورق حرير", "Kraft Bag with Tissue", P(9218541), 45, { rating: 4.6, sold90: 72 }],
    ["window-kraft-box", "gift-boxes", "علبة كرافت مفتوحة", "Open Kraft Gift Box", P(7957723), 75, { rating: 4.6, sold90: 34 }],
    ["sage-kraft-bags", "gift-boxes", "حقائب كرافت زيتية", "Sage Kraft Bags", P(8557942), 55, { rating: 4.4, sold90: 27 }],
    ["twist-handle-bags", "gift-boxes", "حقائب كرافت بمقبض ملفوف", "Twist-Handle Kraft Bags", P(1666067), 50, { rating: 4.7, sold90: 46 }],
    // Soap & bath
    ["cloud-bath-bombs", "soap-bath", "قنابل استحمام بيضاء", "Cloud Bath Bombs", P(6683019), 280, { rating: 4.8, sold90: 47 }],
    ["loofah-bath-trio", "soap-bath", "٣ قنابل استحمام على ليفة", "Bath Bomb Trio on Loofah", P(7924192), 340, { rating: 4.7, sold90: 35 }],
    ["mesh-bag-bombs", "soap-bath", "قنابل استحمام في شبكة قطن", "Bath Bombs in a Cotton Net", P(6682989), 310, { rating: 4.6, sold90: 29 }],
    ["rose-sponge-set", "soap-bath", "قنبلة استحمام وسفنجة بحر", "Bath Bomb and Sea Sponge", P(6724338), 260, { rating: 4.8, sold90: 31 }],
    ["olive-leaf-bombs", "soap-bath", "قنابل استحمام بورق زيتون", "Olive Leaf Bath Bombs", P(6683006), 290, { rating: 4.5, sold90: 19 }],
    ["clay-layer-soap", "soap-bath", "صابون طين طبقات", "Layered Clay Soap", P(5420490), 140, { compareAtPrice: 170, rating: 4.9, sold90: 58 }],
    ["bath-ritual-bowl", "soap-bath", "طقم استحمام في وعاء", "Bath Ritual Bowl Set", P(6683000), 450, { rating: 4.7, sold90: 22 }],
    ["pink-bath-salts", "soap-bath", "ملح استحمام وردي", "Pink Bath Salts", P(20862392), 220, { rating: 4.6, sold90: 26 }],
    // Baskets
    ["handled-tray-basket", "weaving-baskets", "سلة خوص بمقبضين", "Handled Tray Basket", P(2113125), 480, { rating: 4.8, sold90: 24 }],
    ["cream-wicker-pair", "weaving-baskets", "سلتا خوص بلون كريمي", "Cream Wicker Pair", P(17836852), 650, { rating: 4.6, sold90: 15 }],
    ["hanging-market-basket", "weaving-baskets", "سلة تسوق معلقة", "Hanging Market Basket", P(33566970), 390, { rating: 4.7, sold90: 18 }],
    ["aswan-straw-baskets", "weaving-baskets", "سلال قش", "Straw Baskets", P(34667143), 560, { rating: 4.9, sold90: 21 }],
    // Leather
    ["leaf-charm-journal", "leather-goods", "دفتر جلد بتعليقة ورقة شجر", "Leaf Charm Journal", P(35810927), 590, { rating: 4.8, sold90: 27 }],
    ["chestnut-notebook", "leather-goods", "دفتر جلد بني بشريط مطاطي", "Chestnut Leather Notebook", P(8489918), 420, { rating: 4.7, sold90: 19 }],
    ["tooled-backpack-purse", "leather-goods", "حقيبة ظهر جلد محفور", "Tooled Leather Backpack", P(12442672), 1650, { rating: 4.6, sold90: 11 }],
    ["embossed-flap-pouch", "leather-goods", "محفظة جلد بقلاب منقوش", "Embossed Flap Pouch", P(13870014), 380, { rating: 4.5, sold90: 13 }],
    // Woodware
    ["slotted-beech-spoons", "wood-botanicals", "ملاعق زان بفتحات", "Slotted Beech Spoons", P(5507645), 190, { rating: 4.7, sold90: 32 }],
    ["tied-spoon-bundle", "wood-botanicals", "حزمة ملاعق خشبية", "Tied Spoon Bundle", P(6962748), 240, { rating: 4.8, sold90: 25 }],
    ["acacia-board-set", "wood-botanicals", "ألواح تقطيع أكاسيا", "Acacia Board Set", P(17974511), 520, { rating: 4.6, sold90: 17 }],
    ["pine-keepsake-box", "wood-botanicals", "صندوق ذكريات خشب صنوبر", "Pine Keepsake Box", P(221004), 330, { rating: 4.9, sold90: 22 }],
  ],
});
