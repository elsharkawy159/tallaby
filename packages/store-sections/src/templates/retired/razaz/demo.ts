/**
 * Razaz's demo store and its own content (`razaz`, the second alternate
 * template of the `perfumes` niche: body mists, musk and everyday scents in
 * small and travel sizes, and gift boxes; no niche pack).
 *
 * Photos: NOT generated yet. Every photo points at its planned path in
 * `library-media/editions/perfumes-razaz/` (`editionPhoto`); the prompts are in
 * `.editions-inbox/16-alternates/perfumes-razaz/PROMPTS.md` (one prompt per
 * file below), in the theme's palette (orchid, pearl blush, sorbet peach,
 * mint, lilac). Packshots are one product each, whole on pure white, the 3:4
 * product stage. When they arrive: check each by eye (no people, hands or
 * reflections of people, no text, labels or logos, no bottle or cap that
 * copies a known brand), upload without overwrite, and write the date here.
 * Not shared with Shaza (the niche's primary) or Anbar.
 * Slots: the hero is `scene-hero-tall` (a frosted mist on a pastel riser);
 * the moods' photos are `scene-tile-1..4` (fresh, sweet, floral, soft musk, in
 * category order); the sizes are `scene-size-1..3` (travel, everyday, gift);
 * the banner is `scene-banner` (an open gift box); the About page is
 * `scene-hero-wide` (bottles on stepped risers).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the scents, notes and sizes, true for any
 * body mist and perfume shop, simple MSA. It says nothing about how long a
 * scent lasts or how far it carries, names no brand, never says "original"
 * or "inspired by", and states no volume, rating, count or service. No copy
 * holds the theme's Arabic name (the Liquid checks forbid it in section
 * settings). No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "perfumes-razaz";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** The moods, in category order: their names and the notes the seller writes under each. */
export const MOODS: readonly { name: ReturnType<typeof L>; note: ReturnType<typeof L> }[] = [
  { name: L("منعش", "Fresh"), note: L("ليمون، برغموت، نعناع", "Lemon, bergamot, mint") },
  { name: L("حلو", "Sweet"), note: L("فانيليا، كراميل، توت", "Vanilla, caramel, berries") },
  { name: L("زهري", "Floral"), note: L("ورد، فاوانيا، ياسمين", "Rose, peony, jasmine") },
  { name: L("مسك ناعم", "Soft musk"), note: L("مسك أبيض، زهر القطن، بودرة", "White musk, cotton flower, powder") },
];

/** The sizes, in the guide's order. */
export const SIZES: readonly { title: ReturnType<typeof L>; line: ReturnType<typeof L> }[] = [
  { title: L("للسفر", "Travel"), line: L("عبوات صغيرة تناسب الحقيبة.", "Small bottles that fit a bag.") },
  { title: L("لكل يوم", "Everyday"), line: L("الحجم المعتاد للاستخدام اليومي.", "The usual size for daily use.") },
  { title: L("للهدايا", "Gifts"), line: L("علب فيها أكثر من عطر.", "Boxes with more than one scent.") },
];

/** Razaz's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("معطّرات جسم وعطور ومسك بأحجام السفر", "Body mists, perfume and musk in travel sizes")],
  hero: {
    alt: L("زجاجة معطّر جسم وردية على قاعدة شفافة ملوّنة مع شرائح ليمون وبتلات", "A pink body mist bottle on a pastel acrylic riser with lemon slices and petals"),
    eyebrow: L("أحجام للسفر ولكل يوم", "Travel and everyday sizes"),
    title: L("معطّرات جسم وعطور ومسك", "Body mists, perfume and musk"),
    line: L("روائح منعشة وحلوة وزهرية، وعلب هدايا.", "Fresh, sweet and floral scents, and gift boxes."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("اختر حسب مزاجك", "Pick your mood"),
    line: L("لكل مزاج نفحاته، من المنعش إلى المسك.", "Each mood has its notes, from fresh to musk."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث المعطّرات والعطور في المتجر.", "The newest mists and perfumes in the shop."),
    },
  },
  banner: {
    alt: L("علبة هدية مفتوحة فيها ثلاث زجاجات عطر صغيرة على خلفية خوخية", "An open gift box with three small perfume bottles on a peach background"),
    title: L("علب هدايا", "Gift boxes"),
    line: L("عطور ومعطّرات صغيرة في علبة واحدة.", "Small perfumes and mists in one box."),
    cta: L("تسوّق الهدايا", "Shop gifts"),
  },
  newsletter: {
    title: L("جديد المتجر", "What's new"),
    line: L("رسالة عند وصول روائح جديدة إلى المتجر.", "A letter when new scents arrive in the shop."),
  },
  footer: { line: L("معطّرات جسم وعطور ومسك بأحجام صغيرة.", "Body mists, perfume and musk in small sizes.") },
  about: {
    title: L("معطّرات جسم وعطور ومسك", "Body mists, perfume and musk"),
    line: L("روائح منعشة وحلوة وزهرية ومسك.", "Fresh, sweet, floral and musk scents."),
    alt: L("زجاجات عطر صغيرة ملوّنة على قواعد شفافة متدرجة", "Small coloured perfume bottles on stepped acrylic risers"),
    text: L(
      "نختار معطّرات جسم وعطورًا ومسكًا بأحجام للسفر ولكل يوم، وعلب هدايا، ونرتّبها حسب المزاج.\nوتجد نفحات كل عطر وحجمه في صفحته.",
      "We choose body mists, perfume and musk in travel and everyday sizes, and gift boxes, sorted by mood.\nEach product's page lists its notes and size.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي عطر أو حجم.", "Ask us about any scent or size."),
  },
  faq: {
    line: L("الروائح والأحجام والطلبات.", "Scents, sizes and orders."),
    items: [
      { question: L("كيف أختار العطر المناسب؟", "How do I choose a scent?"), answer: L("ابدأ بالمزاج الذي تحبه في الصفحة الرئيسية، وتجد نفحات كل مزاج تحت اسمه.", "Start with the mood you like on the home page; each mood lists its notes.") },
      { question: L("أين أجد نفحات كل عطر؟", "Where do I find a scent's notes?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("هل تتوفر أحجام مختلفة؟", "Are there different sizes?"), answer: L("تظهر الأحجام المتاحة في صفحة كل منتج.", "The sizes on offer are shown on each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    ...Object.fromEntries(MOODS.flatMap(({ name, note }, i) => [[`mood-${i + 1}-name`, name], [`mood-${i + 1}-note`, note]])),
    "sizes-title": L("حجم لكل استخدام", "A size for every use"),
    "sizes-line": L("عبوات للسفر، وأحجام لكل يوم، وعلب للهدايا.", "Travel bottles, everyday sizes and gift boxes."),
    ...Object.fromEntries(SIZES.flatMap(({ title, line }, i) => [[`size-${i + 1}-title`, title], [`size-${i + 1}-line`, line]])),
    "sizes-cta": L("كل المنتجات", "All products"),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("banner"),
    about: scene("hero-wide"),
    custom: Object.fromEntries(SIZES.map((_, i) => [`size-${i + 1}`, scene(`size-${i + 1}`)])),
  },
};

type Scent = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, all fresh, sweet and floral; the soft musk mood comes last, so
 * the category row (the 4th category) repeats none of the two grids.
 */
const scents: Scent[] = [
  ["citrus-body-mist", "fresh", "معطّر جسم بالحمضيات", "Citrus body mist", 280, "معطّر جسم بنفحات الليمون والبرغموت.", "A body mist with notes of lemon and bergamot."],
  ["vanilla-body-mist", "sweet", "معطّر جسم بالفانيليا", "Vanilla body mist", 280, "معطّر جسم بنفحات الفانيليا والكراميل.", "A body mist with notes of vanilla and caramel."],
  ["peony-eau-de-toilette", "floral", "عطر الفاوانيا", "Peony eau de toilette", 650, "عطر بنفحات الفاوانيا والورد.", "An eau de toilette with notes of peony and rose."],
  ["mint-travel-spray", "fresh", "عطر منعش بحجم السفر", "Fresh travel spray", 220, "عطر بنفحات النعناع والليمون في عبوة صغيرة.", "A scent with notes of mint and lemon in a small bottle."],
  ["caramel-eau-de-parfum", "sweet", "عطر الكراميل", "Caramel eau de parfum", 590, "عطر بنفحات الكراميل والفانيليا.", "An eau de parfum with notes of caramel and vanilla."],
  ["rose-body-mist", "floral", "معطّر جسم بالورد", "Rose body mist", 280, "معطّر جسم بنفحات الورد والياسمين.", "A body mist with notes of rose and jasmine."],
  ["lemon-hair-mist", "fresh", "معطّر شعر بالليمون", "Lemon hair mist", 240, "معطّر للشعر بنفحات الليمون والنعناع.", "A hair mist with notes of lemon and mint."],
  ["floral-gift-box", "floral", "علبة هدية بعطور زهرية", "Floral gift box", 750, "علبة فيها ثلاثة عطور زهرية صغيرة.", "A box with three small floral scents."],
  ["berry-travel-set", "sweet", "مجموعة عطور حلوة بحجم السفر", "Sweet travel set", 520, "عطران صغيران بنفحات التوت والفانيليا.", "Two small scents with notes of berries and vanilla."],
  ["white-musk-body-mist", "musk", "معطّر جسم بالمسك الأبيض", "White musk body mist", 290, "معطّر جسم بنفحات المسك الأبيض والبودرة.", "A body mist with notes of white musk and powder."],
  ["soft-musk-eau-de-parfum", "musk", "عطر المسك الناعم", "Soft musk eau de parfum", 620, "عطر بنفحات المسك وزهر القطن.", "An eau de parfum with notes of musk and cotton flower."],
  ["musk-gift-box", "musk", "علبة هدية بالمسك", "Musk gift box", 690, "علبة فيها معطّر جسم وعطر صغير بالمسك.", "A box with a musk body mist and a small musk perfume."],
];

const catalogue = demoStore({
  name: L("رذاذ", "Razaz"),
  description: L("معطّرات جسم وعطور ومسك بأحجام صغيرة.", "Body mists, perfume and musk in small sizes."),
  categories: [
    ["fresh", "عطور منعشة", "Fresh scents", scene("tile-1")],
    ["sweet", "عطور حلوة", "Sweet scents", scene("tile-2")],
    ["floral", "عطور زهرية", "Floral scents", scene("tile-3")],
    // Soft musk is 4th, so the category row (the 4th category) fills for a store with four categories.
    ["musk", "عطور المسك", "Musk scents", scene("tile-4")],
  ],
  products: scents.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === scents[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
