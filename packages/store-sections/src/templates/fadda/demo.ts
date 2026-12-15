/**
 * Fadda's demo store and own content (Fadda Studio, a sterling silver ring
 * studio). Fadda is native to its niche (silver jewelry has no pack yet), so
 * its copy lives here, in kit slots, and a future silver pack replaces it
 * through the binds. Copy kept from the tree look where it was true for any
 * silver studio; the tree look's press quotes and buyer reviews are gone (a
 * template shows no invented quotes), and so are the ratings (no invented
 * figures).
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, lettering, hallmarks or
 * logos) in the public `library-media` bucket, `editions/silver-jewelry/`:
 * the hero, one tile per category and the bench as `scene-<slot>`, and the
 * eight products as white-background packshots named by slug.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

const photo = (name: string) => editionPhoto("silver-jewelry", name);

const PHOTOS = {
  /** A sculpted ring standing on graphite stone (square). */
  hero: photo("scene-hero"),
  /** Category tiles, 3:4. */
  rings: photo("scene-tile-1"),
  stacks: photo("scene-tile-2"),
  bridal: photo("scene-tile-3"),
  bands: photo("scene-tile-4"),
  sets: photo("scene-tile-5"),
  /** A silversmith's bench by a tall window (the story and the about page). */
  bench: photo("scene-about"),
};

/** The demo products' white-background packshots, by slug. */
const shot = (slug: string) => photo(slug);

const STORE = demoStore({
  name: L("فضة ستوديو", "Fadda Studio"),
  description: L("خواتم ودبل من الفضة الاسترليني.", "Sterling silver rings and bands."),
  categories: [
    ["rings", "خواتم", "Rings", PHOTOS.rings],
    ["stacks", "خواتم متراكبة", "Stacks", PHOTOS.stacks],
    ["bridal", "زفاف", "Bridal", PHOTOS.bridal],
    ["bands", "دبل", "Bands", PHOTOS.bands],
    ["sets", "تشكيلات", "Selections", PHOTOS.sets],
  ],
  // Newest first. Rings hold three, so the category carousel (the 1st category) shows a full row of three.
  products: [
    ["sculpted-silver-ring", "rings", "خاتم فضة منحوت", "Sculpted Silver Ring", shot("sculpted-silver-ring"), 950, { isFeatured: true, sold90: 180 }],
    ["leaf-pair-rings", "rings", "زوج خواتم فضة", "Silver Ring Pair", shot("leaf-pair-rings"), 1150, { sold90: 60 }],
    ["everyday-stack", "stacks", "طقم ٥ خواتم متراكبة", "Everyday Stack of Five", shot("everyday-stack"), 1650, { sold90: 96 }],
    ["eternity-stack", "stacks", "طقم خواتم بأحجار", "Stone-set Stack", shot("eternity-stack"), 2100, { sold90: 40 }],
    ["promise-ring", "rings", "خاتم وعد بحجر", "Gem-set Promise Ring", shot("promise-ring"), 2400, { isFeatured: true, sold90: 44 }],
    ["engagement-ring-box", "bridal", "خاتم خطوبة في علبة", "Engagement Ring in a Box", shot("engagement-ring-box"), 2900, { sold90: 30 }],
    ["engraved-bands", "bands", "دبلتان محفورتان", "Engraved Band Pair", shot("engraved-bands"), 1250, { sold90: 71 }],
    ["ring-tray-set", "sets", "تشكيلة خواتم", "Ring Selection", shot("ring-tray-set"), 1100, { compareAtPrice: 1290, inStock: false, sold90: 58 }],
  ],
});

/** No ratings: a template shows no invented figures (`demoStore` gives every product one). */
export const DEMO = { ...STORE, products: STORE.products.map((product) => ({ ...product, rating: null })) };

const NO_SPAM = L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time.");

/** Fadda Studio's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خواتم ودبل من فضة ٩٢٥", "Rings and bands in 925 silver"),
    L("المقاس والخامة مذكوران لكل قطعة", "Size and metal listed for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  labels: { about: L("حكايتنا", "Our story") },
  hero: {
    alt: L("خاتم فضة منحوت على سطح غامق", "A sculpted silver ring on a dark surface"),
    eyebrow: L("فضة استرليني ٩٢٥", "925 sterling silver"),
    title: L("خواتم فضة لكل يوم", "Silver rings for every day"),
    line: L("خواتم فردية وأطقم خواتم متراكبة من فضة ٩٢٥.", "Single rings and stacking sets in 925 silver."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("اختر قطعتك", "Find your piece"),
    line: L("خواتم ودبل وأطقم متراكبة وخواتم خطوبة.", "Rings, bands, stacks and engagement rings."),
  },
  products: {
    primary: {
      title: L("خواتم وصلت حديثًا", "New rings in"),
      line: L("أحدث الخواتم والدبل في المتجر.", "The newest rings and bands in the store."),
    },
  },
  story: {
    alt: L("طاولة صائغ عليها أدوات وأطباق", "A silversmith's bench with tools and dishes"),
    eyebrow: L("منتجاتنا", "Our pieces"),
    title: L("خواتم من فضة ٩٢٥", "Rings in 925 silver"),
    text: L(
      "نختار خواتم ودبلًا من فضة ٩٢٥، ونذكر المقاس والخامة والتشطيب لكل قطعة.",
      "We pick rings and bands in 925 silver, with the size, metal and finish of every piece.",
    ),
    cta: L("حكايتنا", "Our story"),
  },
  trust: [
    { title: L("فضة ٩٢٥", "925 silver"), line: L("الخامة مذكورة لكل قطعة", "The metal listed for every piece") },
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("مقاس كل خاتم في صفحته", "Every ring's size on its page") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease"), line: L("خامة ومقاس واضحان، ونجيب عن أي سؤال.", "Clear metal and size, and answers to any question.") },
  newsletter: {
    eyebrow: L("رسالة الشهر", "Monthly letter"),
    title: L("تعرّف على القطع الجديدة أولًا", "See new pieces first"),
    line: L("رسالة قصيرة كل شهر عن أحدث القطع في المتجر.", "A short letter each month about the newest pieces in the store."),
    note: NO_SPAM,
  },
  footer: { line: L("خواتم ودبل من الفضة الاسترليني.", "Sterling silver rings and bands.") },
  about: {
    line: L("خواتم ودبل من الفضة الاسترليني.", "Sterling silver rings and bands."),
    alt: L("طاولة صائغ عليها أدوات وأطباق", "A silversmith's bench with tools and dishes"),
    eyebrow: L("منتجاتنا", "Our pieces"),
    title: L("خواتم من الفضة", "Silver rings"),
    text: L("نختار خواتم ودبلًا من فضة ٩٢٥، ونعرض المقاس والخامة لكل قطعة.", "We pick rings and bands in 925 silver, with the size and metal of every piece."),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن مقاس أو قطعة.", "Contact us with any question about a size or a piece."),
    heading: L("سؤال عن مقاس أو قطعة", "A question about a size or a piece"),
  },
  faq: {
    line: L("الفضة والمقاسات والعناية.", "Silver, sizing and care."),
    question: L("هل تتغير الفضة مع الوقت؟", "Does silver tarnish?"),
    answer: L(
      "قد تغمق الفضة بفعل الهواء والرطوبة. امسحها بقطعة قماش ناعمة واحفظها في كيس مغلق.",
      "Silver can darken with air and humidity. Wipe it with a soft cloth and keep it in a closed pouch.",
    ),
    items: [
      {
        question: L("هل تتغير الفضة مع الوقت؟", "Does silver tarnish?"),
        answer: L(
          "قد تغمق الفضة بفعل الهواء والرطوبة. امسحها بقطعة قماش ناعمة واحفظها في كيس مغلق.",
          "Silver can darken with air and humidity. Wipe it with a soft cloth and keep it in a closed pouch.",
        ),
      },
      {
        question: L("كيف أعرف مقاس الخاتم؟", "How do I find my ring size?"),
        answer: L(
          "قِس قطر خاتم لديك من الداخل بالمليمتر وقارنه بالمقاسات في صفحة القطعة، أو تواصل معنا.",
          "Measure the inside width of a ring you own in millimetres and compare it with the sizes on the piece's page, or contact us.",
        ),
      },
      {
        question: L("ما معنى فضة ٩٢٥؟", "What does 925 silver mean?"),
        answer: L("أن ٩٢٫٥٪ منها فضة خالصة، والباقي معدن آخر يقوّيها.", "It is 92.5% pure silver, with another metal to make it stronger."),
      },
      {
        question: L("كيف يتم التوصيل؟", "How does delivery work?"),
        answer: L("تظهر طرق التوصيل وتكلفته عند إتمام الطلب حسب عنوانك.", "Delivery options and their cost are shown at checkout for your address."),
      },
      {
        question: L("هل يمكنني استبدال القطعة؟", "Can I exchange a piece?"),
        answer: L("الاستبدال والاسترجاع حسب سياسة المتجر المذكورة في صفحة السياسات.", "Exchanges and returns follow the store's policy, shown on its policy page."),
      },
    ],
  },
  // The studio's terms: what every ring's page states.
  features: {
    eyebrow: L("الخامات والعناية", "Materials & care"),
    title: L("ما نذكره لكل خاتم", "What we list for every ring"),
    line: L("تفاصيل واضحة في صفحة كل قطعة.", "Clear details on every piece's page."),
    items: [
      { title: L("المعدن", "Metal"), line: L("فضة استرليني ٩٢٥.", "925 sterling silver.") },
      { title: L("التشطيب", "Finish"), line: L("مطفي أو لامع.", "Brushed or polished.") },
      { title: L("المقاس", "Size"), line: L("المقاس مذكور لكل خاتم.", "The size is listed for every ring.") },
      { title: L("العناية", "Care"), line: L("امسحها بقطعة قماش ناعمة واحفظها في كيس مغلق.", "Wipe it with a soft cloth and keep it in a closed pouch.") },
    ],
  },
  photos: {
    // One square photo: the editorial hero frames it, with no phone crop.
    hero: { wide: PHOTOS.hero },
    story: PHOTOS.bench,
  },
};
