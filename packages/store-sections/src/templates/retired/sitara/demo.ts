/**
 * Sitara's demo store and its own content (`sitara`, modest womenswear; no
 * niche pack yet).
 *
 * The catalog is the tree look's, unchanged: four categories, ten pieces.
 * Photos: Pexels, checked by eye 2026-10-21: dresses, blouses, coats and
 * knits on rails and hangers, folded scarves and two handbags; no people, no
 * hands, no mannequins and no logos. Hero 19733576 (dresses on a black rail),
 * story and about 8387812 (blouses and knits on a gold rail), banner 8386646
 * (a boutique's rails).
 *
 * The tree look's customer quotes, gift cards and instalment lines are gone:
 * a theme holds no invented reviews and promises no payment terms. The copy
 * addresses women, as the niche and the tree look did (template-copywriter §1).
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LookDefaults } from "../../editions/types";
import { demoStore, pexels } from "../../library-template";

const PHOTOS = {
  dressRail: pexels(19733576),
  blouseRail: pexels(9594684),
  boutique: pexels(8386646, 1600),
  roseDresses: pexels(30460549, 900),
  neutralRack: pexels(5706270, 900),
  knitHangers: pexels(5706277, 900),
  scarvesLadder: pexels(11770736, 900),
  scarfStack: pexels(5475167, 900),
  whiteBag: pexels(3808229, 900),
  taupeBag: pexels(35324419, 900),
  redDress: pexels(19895956, 900),
  creamCoat: pexels(4641825, 900),
  goldRail: pexels(8387812),
};

/** Sitara's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("قصات طويلة وأقمشة غير شفافة", "Long cuts in opaque fabrics"),
    L("الطول والمقاس في صفحة كل قطعة", "Length and size on every piece's page"),
    L("تسوّقي بسهولة من هاتفك", "Shop easily from your phone"),
  ],
  footer: { line: L("ملابس محتشمة بقصات طويلة وأقمشة ناعمة.", "Modest wear in long cuts and soft fabrics.") },
  hero: {
    alt: L("فساتين سهرة ويومية على حامل أسود", "Evening and day dresses on a black rail"),
    eyebrow: L("الموسم الجديد", "New season"),
    title: L("فساتين وأطقم بقصات طويلة", "Long-cut dresses and sets"),
    line: L("أكمام طويلة وأقمشة ناعمة لكل يوم وللمناسبات.", "Long sleeves and soft fabrics for every day and occasions."),
    cta: L("تسوّقي الجديد", "Shop new in"),
  },
  categories: { title: L("تسوّقي حسب القسم", "Shop by category") },
  products: { primary: { title: L("الأكثر طلبًا", "Most loved"), line: L("القطع التي تختارها العميلات أكثر.", "The pieces customers choose most.") } },
  story: {
    alt: L("بلوزات وتريكو بألوان هادئة على حامل ذهبي", "Soft-coloured blouses and knits on a gold rail"),
    eyebrow: L("القصّات", "The cuts"),
    title: L("قصات طويلة وتصميم أنيق", "Long cuts, elegant design"),
    text: L("فساتين وأطقم طويلة بأكمام، والطول والمقاس مذكوران في صفحة كل قطعة.", "Long dresses and sets with sleeves, with the length and size listed on every piece's page."),
    cta: L("اعرفي أكثر", "Learn more"),
  },
  banner: {
    alt: L("حوامل ملابس في متجر بألوان هادئة", "Clothing rails in a softly lit shop"),
    eyebrow: L("طبقات وطرح", "Layers and scarves"),
    title: L("طبقة لكل إطلالة", "A layer for every outfit"),
    line: L("كارديجان وبالطو وشالات تُنسّق مع كل قطعة.", "Cardigans, coats and scarves that go with every piece."),
    cta: L("تسوّقي الطبقات", "Shop layers"),
  },
  promises: { title: L("في كل قطعة", "In every piece") },
  trust: [
    { title: L("قصات طويلة", "Long cuts"), line: L("فساتين وأطقم بأكمام طويلة", "Dresses and sets with long sleeves") },
    { title: L("الطول مذكور", "Length listed"), line: L("الطول والمقاس في صفحة كل قطعة", "Length and size on every piece's page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلبي بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("تواصلي معنا", "Contact us"), line: L("لأي سؤال عن مقاس أو طول", "With any question about a size or length") },
  ],
  newsletter: {
    title: L("اعرفي الجديد أولًا", "Hear about new pieces first"),
    line: L("القطع الجديدة وأخبار المتجر في بريدك الإلكتروني.", "New pieces and store news in your inbox."),
  },
  about: {
    line: L("ملابس محتشمة بقصات طويلة وأقمشة ناعمة.", "Modest wear in long cuts and soft fabrics."),
    alt: L("بلوزات وتريكو بألوان هادئة على حامل ذهبي", "Soft-coloured blouses and knits on a gold rail"),
    title: L("قصات طويلة وتصميم أنيق", "Long cuts, elegant design"),
    text: L(
      "نختار فساتين وأطقمًا طويلة بأكمام، ونكتب الطول والمقاس في صفحة كل قطعة.\nتواصلي معنا لأي سؤال عن مقاس أو طول.",
      "We choose long dresses and sets with sleeves, and list the length and size on every piece's page.\nContact us with any question about a size or length.",
    ),
  },
  contact: {
    title: L("تواصلي معنا", "Contact us"),
    line: L("اسألي عن مقاس أو طول، وسنرد عليك.", "Ask about a size or length, and we will reply."),
  },
  faq: {
    line: L("الأطوال والمقاسات والخامات.", "Lengths, sizes and fabrics."),
    items: [
      { question: L("ما طول الفساتين؟", "How long are the dresses?"), answer: L("يظهر طول كل فستان في صفحة المنتج.", "Each dress's length is shown on its product page.") },
      { question: L("هل الأقمشة شفافة؟", "Are the fabrics see-through?"), answer: L("خامة كل قطعة مذكورة في صفحتها.", "Each piece's page lists its fabric.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجدين شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.dressRail }, story: PHOTOS.goldRail, banner: PHOTOS.boutique },
};

export const DEMO = demoStore({
  name: L("سِتارة", "Sitara"),
  description: L("قصات طويلة وأقمشة ناعمة.", "Long cuts, soft fabrics."),
  categories: [
    ["dresses", "فساتين", "Dresses", PHOTOS.roseDresses],
    ["sets", "أطقم", "Sets", PHOTOS.neutralRack],
    ["layers", "طبقات وطرح", "Layers & scarves", PHOTOS.knitHangers],
    ["bags", "حقائب", "Bags", PHOTOS.whiteBag],
  ],
  products: [
    ["rose-pleated-maxi", "dresses", "فستان ماكسي بليسيه وردي", "Rose Pleated Maxi Dress", PHOTOS.roseDresses, 2400, { isFeatured: true, rating: 4.9, sold90: 140 }],
    ["red-chiffon-dress", "dresses", "فستان شيفون أحمر", "Red Chiffon Dress", PHOTOS.redDress, 2100, { sold90: 46 }],
    ["sage-satin-set", "sets", "طقم ساتان زيتي", "Sage Satin Set", PHOTOS.blouseRail, 3200, { rating: 4.8, sold90: 76 }],
    ["earth-tone-set", "sets", "طقم قميص وبنطلون واسع", "Shirt & Wide Trouser Set", PHOTOS.neutralRack, 2800, { sold90: 38 }],
    ["cream-wool-coat", "layers", "بالطو صوف كريمي", "Cream Wool Coat", PHOTOS.creamCoat, 2600, { compareAtPrice: 2950, sold90: 41 }],
    ["ribbed-cardigan", "layers", "كارديجان تريكو مضلّع", "Ribbed Knit Cardigan", PHOTOS.knitHangers, 1150, { sold90: 33 }],
    ["soft-pashmina", "layers", "شال باشمينا", "Soft Pashmina Scarf", PHOTOS.scarvesLadder, 450, { rating: 4.7, sold90: 90 }],
    ["wool-scarf-trio", "layers", "٣ طرح صوف", "Wool Scarf Trio", PHOTOS.scarfStack, 690, { compareAtPrice: 850, sold90: 52 }],
    ["white-flap-bag", "bags", "حقيبة بيضاء بقفل", "White Flap Bag", PHOTOS.whiteBag, 1850, { rating: 4.8, sold90: 58 }],
    ["taupe-evening-bag", "bags", "حقيبة سهرة بني فاتح", "Taupe Evening Bag", PHOTOS.taupeBag, 1490, { inStock: false, sold90: 20 }],
  ],
});
