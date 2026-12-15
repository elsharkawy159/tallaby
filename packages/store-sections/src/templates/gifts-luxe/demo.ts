/**
 * Wahag's demo store and its own content (`gifts-luxe` with no niche pack):
 * the tree template's candle and gift shop and catalogue, unchanged.
 *
 * Photos and video: Pexels, checked by eye for the tree template
 * (2026-10-28): candles, ceramics, wrapped gifts, soap, macramé, leather and
 * wood only; no people or hands, no printed labels, stamps or logos; no new
 * photo. Video: four gold-patterned candles burning (14898350), its poster
 * the hero photo; story: candles in glass jars (12781290); about: handmade
 * plates and bowls on linen (5566964); tiles and products as before.
 *
 * Gone with the tree template: the making claims ("hand-poured", "poured in
 * small batches"), the shop's address, opening hours and phone in the footer
 * and on the contact page.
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
  heroPoster: pexelsVideoPoster(14898350),
  candleJars: pexels(12781290, 1200),
  handmadePlates: pexels(5566964, 1200),
  // Category photos.
  catCandles: pexels(6311863, 1200),
  catCeramics: pexels(6469143, 1200),
  catGiftBoxes: pexels(14365405, 1200),
  catSoap: pexels(11635439, 1200),
  catWeaving: pexels(6208095, 1200),
  catLeather: pexels(12444596, 1200),
  catWood: pexels(35482197, 1200),
};

/** Wahag's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شموع وخزف وعلب هدايا", "Candles, ceramics and gift boxes"),
    L("صور ومواصفات لكل منتج", "Photos and details for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("شموع وخزف وصابون وعلب هدايا.", "Candles, ceramics, soap and gift boxes.") },
  hero: {
    alt: L("أربع شموع مضاءة بنقوش ذهبية", "Four gold-patterned candles burning"),
    eyebrow: L("شموع وهدايا", "Candles and gifts"),
    title: L("شموع وخزف وعلب هدايا", "Candles, ceramics and gift boxes"),
    line: L(
      "شموع في أوعية زجاجية وقطع خزف وعلب هدايا بأحجام وألوان مختلفة.",
      "Candles in glass jars, ceramics and gift boxes in several sizes and colours.",
    ),
    cta: L("اكتشف الهدايا", "Shop gifts"),
  },
  categories: { eyebrow: L("الأقسام", "Categories"), title: L("هدايا لكل مناسبة", "Gifts for every occasion") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("القطع التي يختارها العملاء أكثر.", "The pieces customers pick most.") } },
  features: {
    title: L("تفاصيل كل منتج", "Every product's details"),
    items: [
      { title: L("الخامة", "Material"), line: L("شمع أو خزف أو جلد أو خشب، مكتوبة بوضوح.", "Wax, ceramic, leather or wood, clearly listed.") },
      { title: L("الحجم", "Size"), line: L("الحجم والأبعاد في صفحة كل منتج.", "Each product's page lists its size.") },
      { title: L("اللون", "Colour"), line: L("صور تُظهر لون كل قطعة.", "Photos that show each piece's colour.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن هدية.", "Contact us with any question about a gift.") },
    ],
  },
  story: {
    alt: L("شموع مضاءة في أوعية زجاجية", "Candles glowing in glass jars"),
    eyebrow: L("التشكيلة", "The range"),
    title: L("شموع وقطع مختارة", "Candles and chosen pieces"),
    text: L(
      "شموع في أوعية زجاج وخزف، ومزهريات وصابون وعلب هدايا بأحجام وألوان مختلفة.",
      "Candles in glass and ceramic jars, vases, soap and gift boxes in several sizes and colours.",
    ),
    cta: L("من نحن", "About us"),
  },
  newsletter: {
    title: L("اشترك ليصلك الجديد أولًا", "Hear about new pieces first"),
    line: L("أخبار المنتجات الجديدة والمجموعات الموسمية.", "News of new pieces and seasonal edits."),
  },
  about: {
    line: L("شموع وخزف وهدايا.", "Candles, ceramics and gifts."),
    alt: L("أطباق وأوعية خزف على قماش كتان", "Ceramic plates and bowls on linen"),
    title: L("قطع مختارة بعناية", "Pieces chosen with care"),
    text: L(
      "نختار شموعًا وخزفًا وصابونًا وقطعًا من الخشب والجلد، ونعرض لكل منها صورًا وتفاصيل واضحة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose candles, ceramics, soap, wood and leather, each with clear photos and details.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تبحث عن هدية لمناسبة معينة؟ اسألنا.", "Looking for a gift for an occasion? Ask us."),
  },
  faq: {
    line: L("الهدايا والمنتجات والطلبات.", "Gifts, products and orders."),
    items: [
      { question: L("هل يمكن إرسال الهدية إلى عنوان آخر؟", "Can I send a gift to another address?"), answer: L("اكتب عنوان المستلم عند إتمام الطلب.", "Enter the recipient's address at checkout.") },
      { question: L("أين أجد حجم المنتج وخامته؟", "Where do I find a product's size and material?"), answer: L("الحجم والخامة مكتوبان في صفحة كل منتج.", "Each product's page lists its size and material.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster },
    story: PHOTOS.candleJars,
    about: PHOTOS.handmadePlates,
  },
};

export const DEMO = demoStore({
  name: L("وَهَج", "Wahag"),
  description: L("شموع وخزف وهدايا.", "Candles, ceramics and gifts."),
  categories: [
    ["candles", "الشموع", "Candles", PHOTOS.catCandles],
    ["ceramics", "الخزف والفخار", "Ceramics", PHOTOS.catCeramics],
    ["gift-boxes", "علب الهدايا", "Gift boxes", PHOTOS.catGiftBoxes],
    ["soap-bath", "الصابون والحمّام", "Soap & bath", PHOTOS.catSoap],
    ["weaving-baskets", "المكرمية", "Macramé", PHOTOS.catWeaving],
    ["leather-goods", "منتجات الجلد", "Leather", PHOTOS.catLeather],
    ["wood-botanicals", "الخشب", "Wood", PHOTOS.catWood],
  ],
  products: [
    // Candles
    ["forest-glass-candle", "candles", "شمعة زجاج غامق بغطاء خشب", "Forest Glass Candle", P(6311847), 850, { isFeatured: true, rating: 4.9, sold90: 74 }],
    ["amber-jar-trio", "candles", "طقم ٣ شموع في أوعية عنبرية", "Amber Jar Candle Trio", P(7004676), 1250, { compareAtPrice: 1450, rating: 4.8, sold90: 61 }],
    ["clip-top-jar-candle", "candles", "شمعة في وعاء زجاجي بقفل", "Clip-Top Jar Candle", P(6311810), 690, { rating: 4.7, sold90: 38 }],
    ["noir-bowl-candle", "candles", "شمعة سوداء في وعاء خشبي", "Noir Candle in Wooden Bowl", P(11145797), 980, { rating: 4.8, sold90: 29 }],
    ["apothecary-amber-candle", "candles", "شمعة في وعاء عنبري", "Amber Apothecary Candle", P(7004675), 520, { rating: 4.6, sold90: 44 }],
    ["pressed-flower-candles", "candles", "شموع بورد مجفف", "Pressed Flower Candles", P(7233925), 1150, { rating: 5, sold90: 23 }],
    ["botanical-tin-candles", "candles", "شموع علب نحاس بأعشاب", "Botanical Tin Candles", P(11497486), 640, { rating: 4.5, sold90: 19, inStock: false }],
    ["eucalyptus-cork-candle", "candles", "شمعة زجاج أخضر بغطاء فلين", "Eucalyptus Cork Candle", P(6311850), 790, { rating: 4.7, sold90: 27 }],
    // Ceramics
    ["ring-stoneware-vase", "ceramics", "مزهرية خزف حجري بحلقة", "Ring Stoneware Vase", P(33105316), 1350, { isFeatured: true, rating: 4.9, sold90: 41 }],
    ["ribbed-white-vase", "ceramics", "مزهرية بيضاء مضلعة", "Ribbed White Vase", P(6770266), 760, { rating: 4.7, sold90: 35 }],
    ["fluted-plinth-vase", "ceramics", "مزهرية بيضاء مخططة", "Fluted White Vase", P(6944986), 690, { rating: 4.6, sold90: 22 }],
    ["moon-floor-vase", "ceramics", "مزهرية قمر بيضاء كبيرة", "Large Moon Vase", P(34022883), 2400, { compareAtPrice: 2750, rating: 4.8, sold90: 16 }],
    ["textured-vase-set", "ceramics", "طقم مزهريات خزف حجري بنقوش", "Textured Stoneware Vase Set", P(31493659), 2900, { rating: 4.8, sold90: 14 }],
    ["fustat-clay-set", "ceramics", "طقم أباريق ومزهريات فخار", "Clay Jug and Vase Set", P(38001670), 1850, { rating: 4.9, sold90: 26 }],
    ["bud-vase-trio", "ceramics", "٣ مزهريات خزف حجري صغيرة", "Stoneware Bud Vase Trio", P(12859529), 980, { rating: 4.7, sold90: 31 }],
    ["glazed-brown-vases", "ceramics", "مزهريات بنية مزججة", "Glazed Brown Vases", P(32856216), 1650, { rating: 4.5, sold90: 12 }],
    // Gift boxes
    ["golden-gift-basket", "gift-boxes", "سلة هدايا بالسيلوفان", "Golden Gift Basket", P(27393960), 2650, { isFeatured: true, rating: 4.9, sold90: 52 }],
    ["linen-pouch-box", "gift-boxes", "علبة كرافت بكيس كتان", "Kraft Box with Linen Pouch", P(8015884), 420, { rating: 4.6, sold90: 47 }],
    ["teal-gift-tower", "gift-boxes", "علب هدايا فيروزية بشريط أسود", "Teal Gift Box Tower", P(33629669), 1450, { rating: 4.8, sold90: 24 }],
    ["gold-sparkle-box", "gift-boxes", "علبة هدايا ذهبية لامعة", "Gold Sparkle Gift Box", P(7826283), 560, { rating: 4.7, sold90: 33 }],
    ["blue-ribbon-box", "gift-boxes", "علبة هدايا زرقاء بشريط ذهبي", "Blue Box, Gold Ribbon", P(33774172), 480, { rating: 4.6, sold90: 28 }],
    ["red-gift-stack", "gift-boxes", "علب هدايا حمراء متراصة", "Red Gift Box Stack", P(6087540), 1250, { compareAtPrice: 1400, rating: 4.8, sold90: 21 }],
    ["emerald-satin-box", "gift-boxes", "علبة هدايا خضراء بشريط ساتان", "Emerald Satin Gift Box", P(31496295), 620, { rating: 4.7, sold90: 18 }],
    ["rose-gift-box", "gift-boxes", "علبة بيضاء بشريط أحمر ووردة", "White Box with a Rose", P(13983751), 890, { rating: 5, sold90: 39 }],
    // Soap & bath
    ["olive-cream-soaps", "soap-bath", "قطعتا صابون بالزيتون والكريمة", "Olive and Cream Soaps", P(4202469), 260, { rating: 4.8, sold90: 66 }],
    ["sage-dish-soap", "soap-bath", "صابونة مريمية على طبق", "Sage Soap on a Dish", P(6690176), 320, { rating: 4.7, sold90: 34 }],
    ["shampoo-bar-stack", "soap-bath", "شامبو صلب ٤ قطع", "Shampoo Bar Stack", P(3737603), 540, { rating: 4.6, sold90: 29 }],
    ["rosemary-layer-soap", "soap-bath", "صابون طبقات بإكليل الجبل", "Rosemary Layer Soap", P(29189982), 290, { rating: 4.8, sold90: 41 }],
    ["sculpted-soap-set", "soap-bath", "طقم صابون منحوت", "Sculpted Soap Set", P(8297186), 480, { rating: 4.5, sold90: 17 }],
    ["honey-oat-soaps", "soap-bath", "صابون عسل وشوفان", "Honey Oat Soaps", P(7173531), 350, { rating: 4.9, sold90: 37 }],
    ["clay-soap-squares", "soap-bath", "مكعبات صابون طين", "Clay Soap Squares", P(4857078), 310, { rating: 4.6, sold90: 22 }],
    ["rose-whip-set", "soap-bath", "طقم صابون وزبدة ورد", "Rose Butter and Soap Set", P(5928023), 590, { rating: 4.7, sold90: 25 }],
    // Macramé
    ["boho-macrame-hanging", "weaving-baskets", "معلقة مكرمية بطراز بوهيمي", "Boho Macramé Hanging", P(12956063), 1150, { rating: 4.8, sold90: 19 }],
    ["driftwood-macrame", "weaving-baskets", "مكرمية على عصا خشبية", "Driftwood Macramé", P(12956041), 1450, { rating: 4.7, sold90: 13 }],
    ["woven-wall-panel", "weaving-baskets", "لوحة مكرمية منسوجة", "Woven Wall Panel", P(35033796), 1350, { rating: 4.6, sold90: 11 }],
    ["fringe-macrame-set", "weaving-baskets", "طقم مكرمية بشراشيب", "Fringe Macramé Set", P(8503256), 1750, { rating: 4.5, sold90: 8 }],
    // Leather
    ["embossed-black-belt", "leather-goods", "حزام أسود منقوش", "Embossed Black Belt", P(38053161), 950, { rating: 4.7, sold90: 16 }],
    ["cognac-belt", "leather-goods", "حزام جلد كونياك", "Cognac Leather Belt", P(35322147), 890, { rating: 4.8, sold90: 21 }],
    ["gold-buckle-belt", "leather-goods", "حزام أسود بإبزيم ذهبي", "Gold Buckle Belt", P(38053193), 920, { rating: 4.6, sold90: 12 }],
    ["forest-croc-belt", "leather-goods", "حزام أخضر بنقشة جلد التمساح", "Forest Croc Belt", P(35322142), 980, { rating: 4.5, sold90: 9 }],
    // Wood
    ["teak-bowl-slab", "wood-botanicals", "أوعية ساج على لوح خشبي", "Teak Bowls on a Slab", P(6944234), 1250, { rating: 4.8, sold90: 18 }],
    ["oak-bowl-set", "wood-botanicals", "وعاء خشب مع أطباق", "Oak Bowl Set", P(8251778), 890, { rating: 4.6, sold90: 14 }],
    ["stacked-teak-bowls", "wood-botanicals", "أوعية ساج متراصة", "Stacked Teak Bowls", P(6944987), 1150, { rating: 4.7, sold90: 12 }],
    ["walnut-pedestal-bowl", "wood-botanicals", "وعاء جوز على قاعدة", "Walnut Pedestal Bowl", P(6952248), 780, { rating: 4.9, sold90: 10 }],
  ],
});
