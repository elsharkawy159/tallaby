/**
 * Zay's demo store and its own content (`zay` with no niche pack): Zay Men.
 *
 * The catalog is the tree look's, unchanged: eight categories, twelve
 * pieces. Photos: Pexels, checked by eye 2026-10-21: tees and shirts on rails
 * and hangers, folded knits, a suit jacket on a wall hook, a shirt shelf and a
 * leather work bag; no people, hands, mannequins or logos. The collage
 * 18199559, 30569741, 5424909; story and about 29765480 (a shirt shelf);
 * banner 7755387 (poplin shirts on a rail).
 *
 * The tree look's WhatsApp buyer messages are gone: a theme holds no invented
 * reviews. `CONTENT` reaches the sections only through `BIND` (home.ts),
 * exactly as a niche pack's does. Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  teeRail: pexels(39277919, 900),
  threeTees: pexels(18199559, 900),
  foldedKnits: pexels(30569741, 900),
  beanie: pexels(30263573, 900),
  workBag: pexels(10919291, 900),
  overshirt: pexels(5424909, 900),
  plaidRail: pexels(39176732, 900),
  poplinRail: pexels(7755387, 900),
  suitJacket: pexels(37524688, 900),
  dressShirt: pexels(1682699, 900),
  shirtShelf: pexels(29765480),
};

/** Zay's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ثلاث قصّات لكل قطعة", "Three fits for every piece"),
    L("جدول مقاسات واضح لكل قطعة", "A clear size chart for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ملابس رجالية أساسية بثلاث قصّات.", "Men's basics in three fits.") },
  hero: {
    alt: L("ثلاثة تيشيرتات مطوية بألوان هادئة", "Three folded tees in calm colours"),
    eyebrow: L("طقم الأسبوع", "The weekday kit"),
    title: L("٣ قطع تكفي أسبوعك", "Three pieces, your whole week"),
    line: L("قطن ثقيل وقصّات مريحة، وكل قطعة تتناسق مع الأخرى.", "Heavy cotton and good fits: every piece goes with the others."),
    cta: L("تسوّق الأساسيات", "Shop the basics"),
    badges: [L("تيشيرت ثقيل", "Heavy tee"), L("تريكو", "Knitwear"), L("قميص خارجي", "Overshirt")],
  },
  categories: { title: L("الأقسام", "Categories") },
  products: { primary: { title: L("هذا الأسبوع", "This week"), line: L("أحدث القطع في المتجر.", "The newest pieces in store.") } },
  story: {
    alt: L("قمصان مطوية على رفوف خشبية", "Folded shirts on wooden shelves"),
    eyebrow: L("الخامات", "Fabrics"),
    title: L("أساسيات بقصّات مدروسة", "Basics, done properly"),
    text: L("كل قطعة بثلاث قصّات: ضيقة وعادية وواسعة، وجدول المقاسات في صفحتها.", "Every piece comes in three fits, slim, regular and relaxed, with the size chart on its page."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  banner: {
    alt: L("قمصان بوبلين على علّاقة", "Poplin shirts on a rail"),
    title: L("قمصان لكل يوم", "Shirts for every day"),
    line: L("قطن بوبلين وفلانيل بقصّات مريحة.", "Poplin and flannel cotton in easy fits."),
    cta: L("تسوّق القمصان", "Shop shirts"),
  },
  promises: { title: L("في كل قطعة", "In every piece") },
  trust: [
    { title: L("ثلاث قصّات", "Three fits"), line: L("ضيقة وعادية وواسعة", "Slim, regular and relaxed") },
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("جدول مقاسات لكل قطعة", "A size chart for every piece") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن مقاس أو قصّة", "With any question about a size or fit") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new pieces first"),
    line: L("رسالة عند وصول قطع جديدة.", "One letter when new pieces arrive."),
  },
  about: {
    line: L("ملابس رجالية أساسية بثلاث قصّات.", "Men's basics in three fits."),
    alt: L("قمصان مطوية على رفوف خشبية", "Folded shirts on wooden shelves"),
    title: L("أساسيات بقصّات مدروسة", "Basics, done properly"),
    text: L(
      "كل قطعة بثلاث قصّات: ضيقة وعادية وواسعة، لتجد مقاسك بسهولة.\nقطن بوزن ٢٤٠ جرامًا، وجدول مقاسات واضح لكل قطعة.",
      "Every piece comes in three fits, slim, regular and relaxed, so you find your size easily.\n240 g cotton and a clear size chart for every piece.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو قصّة.", "Ask about a size or fit."),
  },
  faq: {
    line: L("القصّات والمقاسات والتوصيل.", "Fits, sizes and delivery."),
    items: [
      {
        question: L("أي قصّة أختار؟", "Which fit should I pick?"),
        answer: L("القصّة الضيقة محددة، والعادية مريحة، والواسعة بمقاس واسع. جدول المقاسات في صفحة كل منتج.", "Slim is close cut, regular is easy and relaxed is roomy. Each product page has the size chart."),
      },
      { question: L("ما خامة التيشيرتات؟", "What are the tees made of?"), answer: L("خامة كل قطعة ووزنها مذكوران في صفحتها.", "Each piece's page lists its fabric and weight.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: pexels(18199559, 1200) },
    story: PHOTOS.shirtShelf,
    banner: pexels(7755387, 1600),
    // The collage: three different products, one per caption.
    lookbook: [pexels(18199559, 1200), PHOTOS.foldedKnits, pexels(5424909, 1400)],
  },
};

export const DEMO = demoStore({
  name: L("زي", "Zay"),
  description: L("ملابس رجالية أساسية بثلاث قصّات.", "Men's basics in three fits."),
  categories: [
    ["tees", "تيشيرتات", "Tees", PHOTOS.threeTees],
    ["shirts", "قمصان وقمصان خارجية", "Shirts & overshirts", PHOTOS.plaidRail],
    ["knit", "تريكو", "Knitwear", PHOTOS.foldedKnits],
    ["bags", "حقائب", "Bags", PHOTOS.workBag],
    ["overshirts", "قمصان خارجية", "Overshirts", PHOTOS.overshirt],
    ["tailoring", "بدل وجواكت", "Tailoring", PHOTOS.suitJacket],
    ["formal", "قمصان رسمية", "Dress shirts", PHOTOS.dressShirt],
    ["accessories", "إكسسوارات", "Accessories", PHOTOS.beanie],
  ],
  products: [
    ["heavy-cotton-tee", "tees", "تيشيرت قطن ثقيل", "Heavy Cotton Tee", PHOTOS.teeRail, 450, { isFeatured: true, rating: 4.8, sold90: 320 }],
    ["merino-crew-knit", "knit", "بلوفر ميرينو", "Merino Crew Knit", PHOTOS.foldedKnits, 990, { sold90: 44 }],
    ["leather-work-bag", "bags", "حقيبة عمل جلد", "Leather Work Bag", PHOTOS.workBag, 2100, { rating: 4.8, sold90: 62 }],
    ["tee-three-pack", "tees", "٣ تيشيرتات", "Tee Three-Pack", PHOTOS.threeTees, 1150, { compareAtPrice: 1350, sold90: 88 }],
    ["sand-overshirt", "overshirts", "قميص خارجي رملي", "Sand Overshirt", PHOTOS.overshirt, 1990, { rating: 4.7, sold90: 110 }],
    ["plaid-flannel-shirt", "shirts", "قميص فلانيل كاروهات", "Plaid Flannel Shirt", PHOTOS.plaidRail, 1290, { sold90: 52 }],
    ["poplin-shirt", "shirts", "قميص بوبلين", "Poplin Shirt", PHOTOS.poplinRail, 990, { sold90: 70 }],
    ["unlined-suit-jacket", "tailoring", "جاكيت بدلة بدون بطانة", "Unlined Suit Jacket", PHOTOS.suitJacket, 2900, { sold90: 21 }],
    ["salmon-dress-shirt", "formal", "قميص سلمون", "Salmon Dress Shirt", PHOTOS.dressShirt, 1150, { compareAtPrice: 1350, sold90: 30 }],
    ["rib-beanie", "accessories", "طاقية تريكو مقلّمة", "Striped Rib Beanie", PHOTOS.beanie, 350, { inStock: false, sold90: 18 }],
    // Two more shirts, so the shirts carousel fills its row of four.
    ["shirt-trio", "shirts", "٣ قمصان", "Shirt Trio", pexels(29765480, 900), 2400, { sold90: 16 }],
    ["light-overshirt", "shirts", "قميص خارجي خفيف", "Light Overshirt", PHOTOS.overshirt, 1590, { sold90: 14 }],
  ],
});
