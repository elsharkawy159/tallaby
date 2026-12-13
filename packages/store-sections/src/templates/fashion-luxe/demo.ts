/**
 * Hareer's demo store and its own content (`fashion-luxe` with no niche pack).
 *
 * The catalog is the tree look's, unchanged: four categories, 24 white-studio
 * packshots, newest first. Photos: Pexels, checked 2026-11-11 for the tree
 * look; no new photo. Category tiles: tops 5706275, knits and jackets
 * 10838789, shoes 27609337, bags 5706269. Hero: the season's rail (the poster
 * of video 8580858) wide, the flat lay 14577586 in the framed portrait slot.
 * Story and about 7147454 (a sewing table), banner 6461507 (tools on a table).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no services promised.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  heroWide: pexelsVideoPoster(8580858),
  heroTall: pexels(14577586, 1200),
  story: pexels(7147454, 1200),
  banner: pexels(6461507, 1600),
  catTops: pexels(5706275, 1200),
  catKnits: pexels(10838789, 1200),
  catShoes: pexels(27609337, 1200),
  catBags: pexels(5706269, 1200),
};

const NAME = L("حرير", "Hareer");

/** Hareer's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("تفاصيل ومقاسات واضحة لكل منتج", "Clear details and sizes for every product")],
  hero: {
    alt: L("بالطو وبلوفر بضفائر وحقيبة على رخام أبيض", "A coat, a cable knit and a bag laid on white marble"),
    title: L("قطع هادئة تدوم طويلًا", "Quiet pieces, made to last"),
    line: L("قطن وصوف وجلد طبيعي في قطع مختارة بعناية.", "Cotton, wool and real leather in carefully chosen pieces."),
    cta: L("اكتشف المجموعة", "Explore the edit"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category"), line: L("ملابس وتريكو وأحذية وحقائب.", "Clothes, knits, shoes and bags.") },
  products: {
    primary: {
      title: L("القطع الأكثر طلبًا", "Most-loved pieces"),
      line: L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most."),
    },
  },
  story: {
    alt: L("مقص وبكرات خيط ومتر قياس على طاولة خياطة", "Scissors, thread and a tape measure on a sewing table"),
    eyebrow: L("الخامات والتفاصيل", "Materials and details"),
    title: L("التفاصيل تصنع القطعة", "It is all in the details"),
    text: L("خامات مختارة وتشطيب متقن في كل قطعة، والخامة مذكورة في صفحة كل منتج.", "Chosen fabrics and a careful finish on every piece, with the fabric listed on each product page."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  banner: {
    alt: L("أدوات خياطة على طاولة عمل", "Sewing tools on a work table"),
    eyebrow: L("المجموعة", "The collection"),
    title: L("قطع للعمل والخروج", "Pieces for work and evenings"),
    line: L("قمصان وتريكو وجاكيتات وحقائب بخامات طبيعية.", "Shirts, knits, jackets and bags in natural fabrics."),
    cta: L("تسوّق الكل", "Shop everything"),
  },
  promises: { title: L("ما نقدّمه مع كل قطعة", "With every piece") },
  trust: [
    { title: L("خامات مختارة", "Chosen fabrics"), line: L("قطن وصوف وجلد طبيعي", "Cotton, wool and real leather") },
    { title: L("تفاصيل ومقاسات واضحة", "Clear details and sizes"), line: L("في صفحة كل منتج", "On every product page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن قطعة أو مقاس", "With any question about a piece or a size") },
  ],
  newsletter: {
    title: L("اكتشف المجموعة الجديدة أولًا", "See each new collection first"),
    line: L("أخبار المجموعات الجديدة في بريدك.", "New collections in your inbox."),
  },
  about: {
    line: L("ملابس وأحذية وحقائب مختارة بعناية.", "Clothes, shoes and bags chosen with care."),
    alt: L("مقص وبكرات خيط ومتر قياس على طاولة خياطة", "Scissors, thread and a tape measure on a sewing table"),
    title: L("قطع أقل، بجودة أفضل", "Fewer pieces, better made"),
    text: L(
      "نختار قطعًا قليلة بعناية، بخامات جيدة وتشطيب متقن.\nوفي صفحة كل منتج تفاصيل المقاسات والخامات.",
      "We choose fewer pieces with care, in good fabrics with a careful finish.\nEvery product page shows the sizes and fabrics.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("لأي سؤال عن المقاسات أو الخامات، راسلنا.", "Questions about sizes or fabrics? Write to us."),
  },
  faq: {
    line: L("المقاسات والخامات والطلبات.", "Sizes, fabrics and orders."),
    items: [
      { question: L("كيف أختار المقاس المناسب؟", "How do I choose the right size?"), answer: L("ستجد المقاسات في صفحة كل منتج، ولأي سؤال تواصل معنا.", "Each product page lists its sizes, and you can contact us with any question.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's fabric?"), answer: L("خامة كل قطعة مذكورة في صفحتها.", "Each piece's page lists its fabric.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroWide, tall: PHOTOS.heroTall }, story: PHOTOS.story, banner: PHOTOS.banner },
};

export const DEMO = demoStore({
  name: NAME,
  description: L(
    "ملابس وأحذية وحقائب مختارة بعناية.",
    "Clothes, shoes and bags chosen with care.",
  ),
  categories: [
    ["tops", "التيشيرتات والقمصان", "Tees & shirts", PHOTOS.catTops],
    ["knits", "التريكو والجواكت", "Knits & jackets", PHOTOS.catKnits],
    ["shoes", "الأحذية", "Shoes", PHOTOS.catShoes],
    ["bags", "الحقائب والجلود", "Bags & leather", PHOTOS.catBags],
  ],
  // Newest first. The white tee leads: it is also the best seller, so the home grid (best sellers) shows the newest piece.
  products: [
    [
      "essential-white-tee",
      "tops",
      "تيشيرت قطن أبيض",
      "Essential White Tee",
      P(12025472),
      690,
      { rating: 4.8, sold90: 84 },
    ],
    [
      "cream-overshirt",
      "knits",
      "قميص صوف واسع كريمي",
      "Cream Wool Overshirt",
      P(4641824),
      3400,
      { rating: 4.7, sold90: 21 },
    ],
    [
      "cable-knit-sweater",
      "knits",
      "بلوفر صوف بضفائر",
      "Cable Knit Sweater",
      P(5704187),
      2650,
      { isFeatured: true, rating: 4.9, sold90: 71 },
    ],
    [
      "beige-leather-tote",
      "bags",
      "حقيبة توت جلد بيج",
      "Beige Leather Tote",
      P(36365228),
      4600,
      { rating: 4.9, sold90: 49 },
    ],
    // Tees & shirts
    [
      "noir-cotton-tee",
      "tops",
      "تيشيرت قطن أسود",
      "Noir Cotton Tee",
      P(8532616),
      690,
      { rating: 4.8, sold90: 38 },
    ],
    [
      "navy-check-shirt",
      "tops",
      "قميص كاروه كحلي",
      "Navy Check Shirt",
      P(28297697),
      1390,
      { rating: 4.7, sold90: 55 },
    ],
    [
      "zip-polo-knit",
      "tops",
      "بولو تريكو بسحّاب",
      "Zip Polo Knit",
      P(20763273),
      1650,
      { rating: 4.8, sold90: 33 },
    ],
    [
      "striped-tee",
      "tops",
      "تيشيرت مقلم",
      "Striped Tee",
      P(13181673),
      850,
      { compareAtPrice: 990, rating: 4.6, sold90: 27 },
    ],
    [
      "fitted-white-tee",
      "tops",
      "تيشيرت أبيض مفصل",
      "Fitted White Tee",
      P(11671964),
      750,
      { rating: 4.7, sold90: 24 },
    ],
    // Knits & jackets
    [
      "navy-stripe-knit",
      "knits",
      "بلوفر مقلم كحلي",
      "Navy Stripe Knit",
      P(45982),
      2400,
      { rating: 4.8, sold90: 62 },
    ],
    [
      "black-leather-jacket",
      "knits",
      "جاكيت جلد أسود",
      "Black Leather Jacket",
      P(6044143),
      5600,
      { rating: 4.9, sold90: 58 },
    ],
    [
      "grey-shirt-jacket",
      "knits",
      "جاكيت قميص رمادي",
      "Grey Shirt-Jacket",
      P(13094187),
      3200,
      { rating: 4.7, sold90: 30 },
    ],
    [
      "soft-wool-cardigan",
      "knits",
      "كارديجان صوف ناعم",
      "Soft Wool Cardigan",
      P(9603627),
      2600,
      { rating: 4.6, sold90: 19 },
    ],
    [
      "ribbed-button-cardigan",
      "knits",
      "كارديجان مضلّع بأزرار",
      "Ribbed Button Cardigan",
      P(9603630),
      2200,
      { rating: 4.5, sold90: 12 },
    ],
    // Shoes
    [
      "black-oxfords",
      "shoes",
      "حذاء أكسفورد أسود",
      "Black Oxfords",
      P(15557045),
      3500,
      { rating: 4.9, sold90: 76 },
    ],
    [
      "brown-derbies",
      "shoes",
      "حذاء ديربي بني",
      "Brown Derbies",
      P(15059774),
      3200,
      { rating: 4.8, sold90: 52 },
    ],
    [
      "black-wingtip-brogues",
      "shoes",
      "حذاء بروج أسود",
      "Black Wingtip Brogues",
      P(15557047),
      3600,
      { rating: 4.8, sold90: 31 },
    ],
    [
      "dark-brown-brogues",
      "shoes",
      "حذاء بروج بني غامق",
      "Dark Brown Brogues",
      P(15059775),
      3450,
      { rating: 4.7, sold90: 23 },
    ],
    // Bags & leather
    [
      "pink-quilted-tote",
      "bags",
      "حقيبة يد وردية مبطنة",
      "Pink Quilted Tote",
      P(22432987),
      3800,
      { rating: 4.8, sold90: 67 },
    ],
    [
      "tan-leather-wallet",
      "bags",
      "محفظة جلد عسلي",
      "Tan Leather Wallet",
      P(15763948),
      1150,
      { rating: 4.7, sold90: 44 },
    ],
    [
      "burgundy-duffle-bag",
      "bags",
      "حقيبة سفر جلد نبيتي",
      "Burgundy Leather Duffle",
      P(22434759),
      4400,
      { rating: 4.7, sold90: 26 },
    ],
    [
      "burgundy-quilted-tote",
      "bags",
      "حقيبة يد نبيتي مبطنة",
      "Burgundy Quilted Tote",
      P(22432992),
      3900,
      { rating: 4.6, sold90: 22 },
    ],
    [
      "floral-embroidered-handbag",
      "bags",
      "حقيبة مطرزة بالورود",
      "Floral Embroidered Handbag",
      P(26610519),
      4200,
      { rating: 4.8, sold90: 18 },
    ],
    [
      "scalloped-leather-wallet",
      "bags",
      "محفظة جلد نبيتي",
      "Burgundy Leather Wallet",
      P(22434781),
      1250,
      { rating: 4.6, sold90: 15 },
    ],
  ],
});
