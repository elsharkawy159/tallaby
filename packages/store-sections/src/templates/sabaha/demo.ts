/**
 * Sabaha's demo store and its own content (`sabaha`, no niche pack: the fish
 * and birds niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v5), with no ratings and no previous
 * prices (a template shows no invented figures and no offers). The tree's
 * delivery zones and prices, its free-delivery line and its buyer quotes are
 * gone: they were facts and promises no store can keep as written. Its most
 * ordered product already leads the list, so the newest product is also one
 * the home's best-sellers grid shows. `sold90` only orders the best sellers;
 * it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-21):
 * swimsuits laid flat, goggles on sand, snorkel sets and fins, towels, straw
 * bags, beach umbrellas and an empty pool. No people, no bodies, no brand
 * logos. Hero and about page 9030294 (the pool). No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * The Arabic for swimming («سباحة») is the theme's name without its kasra
 * («سِباحة»), so the Liquid checks still find no theme name in the copy.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  pool: pexels(9030294, 1920),
  poolSmall: pexels(9030294, 1200),
  goggles: pexels(29266554, 900),
  snorkelSet: pexels(21630945, 900),
  fins: pexels(91474, 900),
  laceSwimsuit: pexels(8371478, 900),
  blueSwimsuit: pexels(4271771, 900),
  swimwearFlatLay: pexels(3998649, 900),
  stripedTowel: pexels(30982093, 900),
  pinkTowel: pexels(11664691, 900),
  strawBag: pexels(20817636, 900),
  basketBag: pexels(9071044, 900),
  strawUmbrella: pexels(39123308, 900),
};

/** Sabaha's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("مايوهات ونظارات وأدوات بحر", "Swimwear, goggles and beach gear"),
    L("المقاسات في صفحة كل منتج", "Sizes on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("حمام سباحة أزرق في الشمس", "A blue swimming pool in the sun"),
    eyebrow: L("للبحر وحمام السباحة", "For the pool and the beach"),
    title: L("ملابس سباحة وأدوات بحر", "Swimwear and beach gear"),
    line: L("مايوهات ونظارات سباحة ومناشف وحقائب بحر.", "Swimwear, goggles, towels and beach bags."),
    cta: L("تسوّق الصيف", "Shop summer"),
    cta2: L("وصل حديثًا", "New in"),
    // The moving words.
    badges: [L("مايوهات", "Swimwear"), L("نظارات سباحة", "Goggles"), L("مناشف بحر", "Beach towels")],
  },
  categories: { title: L("عمّ تبحث؟", "What are you looking for?") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  trust: [
    { title: L("صور لكل منتج", "Photos of every product"), line: L("من أكثر من زاوية في صفحته.", "From more than one side, on its page.") },
    { title: L("المقاسات واضحة", "Clear sizes"), line: L("جدول المقاسات في صفحة كل مايوه.", "A size chart on every swimsuit’s page.") },
    { title: L("للبحر وحمام السباحة", "For the pool and the beach"), line: L("مايوهات ونظارات ومناشف وحقائب.", "Swimwear, goggles, towels and bags.") },
    { title: L("اسألنا", "Ask us"), line: L("تواصل معنا لأي سؤال عن مقاس.", "Contact us with any question about a size.") },
  ],
  newsletter: {
    title: L("جديد الصيف في بريدك", "Summer’s new arrivals in your inbox"),
    line: L("رسالة عن أحدث المايوهات وأدوات البحر.", "A letter about the newest swimwear and beach gear."),
  },
  footer: { line: L("مايوهات ونظارات وأدوات بحر للصيف.", "Swimwear, goggles and beach gear for summer.") },
  about: {
    line: L("مايوهات ونظارات وأدوات بحر للصيف.", "Swimwear, goggles and beach gear for summer."),
    alt: L("حمام سباحة خالٍ بحبال الحارات", "An empty pool with lane ropes"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("لوازم السباحة والبحر", "Swim and beach essentials"),
    text: L(
      "نختار مايوهات ونظارات وأدوات سباحة وبحر، ونعرض تفاصيل ومقاسات كل منتج بوضوح.\nتواصل معنا لأي سؤال عن مقاس أو منتج.",
      "We choose swimwear, goggles and swim and beach gear, and show every product’s details and sizes clearly.\nContact us with any question about a size or a product.",
    ),
    more: L("تواصل معنا لأي سؤال عن مقاس أو منتج.", "Contact us with any question about a size or a product."),
    cta: L("تسوّق المايوهات", "Shop swimwear"),
  },
  contact: {
    title: L("اسأل عن مقاس أو منتج", "Ask about a size or a product"),
    line: L("تواصل معنا لأي سؤال عن مقاس أو منتج أو طلب.", "Contact us with any question about a size, a product or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المقاسات والخامات والطلبات.", "Sizes, materials and orders."),
    question: L("كيف أختار المقاس؟", "How do I choose my size?"),
    answer: L("قارن مقاساتك بجدول المقاسات في صفحة المنتج.", "Compare your measurements with the size chart on the product page."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("قارن مقاساتك بجدول المقاسات في صفحة المنتج، أو تواصل معنا.", "Compare your measurements with the size chart on the product page, or contact us.") },
      { question: L("أين أجد خامة المنتج؟", "Where do I find a product’s material?"), answer: L("الخامة مكتوبة في صفحة كل منتج.", "Every product page lists its material.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكن إرجاع المايوه؟", "Can I return a swimsuit?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.pool, tall: PHOTOS.pool },
    story: PHOTOS.poolSmall,
    about: PHOTOS.poolSmall,
  },
};

const catalogue = demoStore({
  name: L("سباحة سويم", "Sabaha Swim"),
  description: L("مايوهات ونظارات وأدوات بحر للصيف.", "Swimwear, goggles and beach gear for summer."),
  categories: [
    ["swim-gear", "أدوات سباحة", "Swim gear", PHOTOS.goggles],
    ["swimwear", "مايوهات", "Swimwear", PHOTOS.blueSwimsuit],
    ["beach", "الشاطئ", "Beach", PHOTOS.strawUmbrella],
    ["bikinis", "بكيني", "Bikinis", PHOTOS.swimwearFlatLay],
    ["snorkel", "أدوات الغطس", "Snorkelling", PHOTOS.snorkelSet],
    ["fins", "زعانف", "Fins", PHOTOS.fins],
    ["towels", "مناشف", "Towels", PHOTOS.stripedTowel],
    ["bags", "حقائب بحر", "Beach bags", PHOTOS.strawBag],
  ],
  products: [
    ["mirror-goggles", "swim-gear", "نظارة سباحة عاكسة", "Mirrored Swim Goggles", PHOTOS.goggles, 450, { sold90: 230 }],
    ["snorkel-fins-set", "snorkel", "طقم غطس وزعانف", "Snorkel and Fins Set", PHOTOS.snorkelSet, 1250, { sold90: 88 }],
    ["striped-beach-towel", "towels", "منشفة بحر مخططة", "Striped Beach Towel", PHOTOS.stripedTowel, 390, { sold90: 160 }],
    ["lace-swimsuit", "swimwear", "مايوه دانتيل أبيض", "White Lace Swimsuit", PHOTOS.laceSwimsuit, 1150, { isFeatured: true, sold90: 72 }],
    ["blue-frill-swimsuit", "swimwear", "مايوه أزرق بكرانيش", "Blue Frill Swimsuit", PHOTOS.blueSwimsuit, 990, { sold90: 64 }],
    ["mix-bikini-set", "bikinis", "طقم بكيني ملوّن", "Colourful Bikini Set", PHOTOS.swimwearFlatLay, 850, { sold90: 50 }],
    ["short-fins", "fins", "زعانف قصيرة", "Short Swim Fins", PHOTOS.fins, 690, { sold90: 34 }],
    ["pink-towel-hat", "towels", "منشفة وقبعة خوص", "Towel and Straw Hat", PHOTOS.pinkTowel, 640, { sold90: 40 }],
    ["straw-tote", "bags", "حقيبة بحر خوص", "Straw Beach Tote", PHOTOS.strawBag, 720, { sold90: 58 }],
    ["basket-bag", "bags", "حقيبة سلة", "Basket Bag", PHOTOS.basketBag, 560, { sold90: 30 }],
    ["straw-umbrella", "beach", "مظلة شاطئ خوص", "Straw Beach Umbrella", PHOTOS.strawUmbrella, 1850, { inStock: false, sold90: 12 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
