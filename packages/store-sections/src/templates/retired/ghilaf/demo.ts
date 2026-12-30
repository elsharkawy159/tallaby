/**
 * Ghilaf's demo store and its own content (`ghilaf`, an alternate template of
 * the `phone-cases` niche: cases for large, compact and foldable phones,
 * screen and camera lens protectors, straps and charms, grips and stands; no
 * niche pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/phone-cases-ghilaf/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (berry, bubble
 * milk, candy pink, lemon sherbet, with clear and frosted plastic). Packshots
 * are white 1:1 on one seamless white paper, shown whole on the 3:4 stage
 * (`STAGE_PAPER`, contain). They go to
 * `library-media/editions/phone-cases-ghilaf/` (`editionPhoto`), never shared
 * with Volt, the niche's primary. Check each by eye before upload: no people,
 * hands or other body parts, no text, logos or brand marks, no real phone
 * model's camera layout (every case has one plain round opening).
 * Slots: the hero is `scene-hero-wide` (a flat lay of cases); the categories'
 * photos are `scene-tile-1..7` (tile-6 is the straps, the 4th category); the finder's photo is
 * `scene-finder` (cases standing in a row); the banner is `scene-banner`
 * (straps and charms); the About page is `scene-hero-tall`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the products, true for any case shop,
 * simple MSA. It names no brand or phone model, claims no fit, drop or
 * shock protection, no "original" or warranty, and holds no rating, count,
 * service, delivery or return term. Which models a product fits is the
 * seller's fact, on each product's page. No copy holds the theme's name
 * («غلاف»), which the Liquid checks forbid in section settings. No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "phone-cases-ghilaf";
/**
 * Photos made again after the check by eye (2026-12-17): the first wide hero
 * ran edge to edge, so a phone crop cut the cases. Uploads never overwrite,
 * so it uses the `-2` file.
 */
const REMADE: ReadonlySet<string> = new Set(["scene-hero-wide"]);
const file = (name: string) => (REMADE.has(name) ? `${name}-2` : name);
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** Ghilaf's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("جرابات وحماية وإكسسوارات للهاتف", "Cases, protectors and phone accessories")],
  hero: {
    eyebrow: L("جرابات وإكسسوارات الهاتف", "Phone cases and accessories"),
    alt: L(
      "جرابات هاتف شفافة وملوّنة وبنقشات مع علاقة خرز وقبضة على ورق وردي فاتح",
      "Clear, coloured and printed phone cases with a beaded strap and a grip on pale pink paper",
    ),
    title: L("ألوان وتصاميم لهاتفك", "Colours and prints for your phone"),
    line: L(
      "جرابات شفافة وسيليكون وبنقشات، وحماية للشاشة والكاميرا، وعلاقات وقبضات.",
      "Clear, silicone and printed cases, screen and camera protectors, straps and grips.",
    ),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("جرابات وحماية وإكسسوارات للهاتف.", "Cases, protectors and phone accessories."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث الجرابات والإكسسوارات في المتجر.", "The newest cases and accessories in the shop."),
    },
  },
  banner: {
    alt: L(
      "علاقات هاتف من الخرز والحبال الملوّنة وتعليقات صغيرة على ورق بلون الليمون",
      "Beaded and coloured cord phone straps with small charms on lemon-yellow paper",
    ),
    title: L("علاقات وتعليقات للهاتف", "Phone straps and charms"),
    line: L("علاقات خرز وعلاقات كتف طويلة وتعليقات صغيرة.", "Beaded straps, long crossbody straps and small charms."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L(
      "رف أبيض عليه جرابات هاتف ملوّنة واقفة وقبضات وعلاقات أمام حائط وردي فاتح",
      "A white shelf of colourful phone cases standing upright, with grips and straps, against a pale pink wall",
    ),
  },
  newsletter: {
    title: L("جديد التصاميم والألوان", "New prints and colours"),
    line: L("رسالة عند وصول تصاميم جديدة إلى المتجر.", "A letter when new designs arrive in the shop."),
  },
  footer: { line: L("جرابات وحماية للشاشة والكاميرا، وعلاقات وقبضات للهاتف.", "Cases, screen and camera protectors, straps and grips.") },
  about: {
    title: L("جرابات وإكسسوارات الهاتف", "Phone cases and accessories"),
    line: L("ألوان وتصاميم للهاتف.", "Colours and prints for your phone."),
    alt: L(
      "رف أبيض عليه جرابات هاتف ملوّنة واقفة وقبضات وعلاقات أمام حائط وردي فاتح",
      "A white shelf of colourful phone cases standing upright, with grips and straps, against a pale pink wall",
    ),
    text: L(
      "نختار جرابات شفافة وسيليكون وبنقشات، وحماية للشاشة والكاميرا، وعلاقات وقبضات للهاتف.\nوتجد في صفحة كل منتج الموديلات التي يناسبها، كما يكتبها المتجر.",
      "We choose clear, silicone and printed cases, screen and camera protectors, straps and grips.\nEach product's page lists the phone models it fits, as the shop writes them.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن موديل هاتفك أو عن أي منتج.", "Ask us about your phone model or any product."),
  },
  faq: {
    line: L("الموديلات والعناية والطلبات.", "Models, care and orders."),
    items: [
      {
        question: L("كيف أعرف أن الجراب يناسب هاتفي؟", "How do I know a case fits my phone?"),
        answer: L("تجد الموديلات التي يناسبها كل منتج في صفحته. وإذا لم تجد موديل هاتفك، تواصل معنا.", "Each product's page lists the models it fits. If your model is not there, contact us."),
      },
      {
        question: L("أين أجد مقاس حماية الشاشة؟", "Where do I find a screen protector's size?"),
        answer: L("في صفحة كل منتج، مع الموديلات التي يناسبها.", "On each product's page, with the models it fits."),
      },
      {
        question: L("كيف أنظّف الجراب؟", "How do I clean a case?"),
        answer: L("تجد طريقة العناية في صفحة كل منتج.", "Each product's page explains how to care for it."),
      },
      {
        question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"),
        answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout."),
      },
      {
        question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"),
        answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns."),
      },
    ],
  },
  custom: {
    "hero-sticker-top": L("شفاف", "Clear"),
    "hero-sticker-big": L("نقشات", "Prints"),
    "hero-sticker-bottom": L("ألوان", "Colours"),
    "finder-title": L("اختر هاتفك", "Pick your phone"),
    "finder-line": L("ابدأ بشكل هاتفك، ثم اختر الجراب.", "Start with your phone's shape, then pick a case."),
    "finder-cta": L("تسوّق", "Shop"),
    "finder-tile-1": L("هاتف كبير", "Large phone"),
    "finder-tile-2": L("هاتف صغير", "Compact phone"),
    "finder-tile-3": L("هاتف قابل للطي", "Foldable phone"),
    "finder-models": L("كل الموديلات", "All models"),
    "finder-alt": L(
      "جرابات هاتف بألوان الحلوى واقفة في صف على ورق وردي، لكل جراب فتحة كاميرا دائرية واحدة",
      "Candy-coloured phone cases standing in a row on pink paper, each with one round camera opening",
    ),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("banner"),
    story: scene("hero-tall"),
    about: scene("hero-tall"),
    custom: { finder: scene("finder") },
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a strap or a charm; the straps come last, so the
 * category row (the 4th category) repeats none of the two grids.
 */
const items: Item[] = [
  ["clear-case", "large-phones", "جراب شفاف", "Clear case", 220, "جراب شفاف بحواف مرنة.", "A clear case with flexible edges."],
  ["tempered-glass", "screen", "حماية شاشة زجاجية", "Tempered glass screen protector", 150, "حماية شاشة من الزجاج المقوّى.", "A tempered glass screen protector."],
  ["printed-case", "compact-phones", "جراب بنقشة زهور", "Floral print case", 260, "جراب بنقشة زهور ملوّنة.", "A case with a colourful floral print."],
  ["pop-grip", "grips", "قبضة هاتف قابلة للطي", "Folding phone grip", 120, "قبضة تُلصق على ظهر الجراب وتُطوى.", "A grip that sticks to the back of the case and folds flat."],
  ["silicone-case", "large-phones", "جراب سيليكون", "Silicone case", 240, "جراب سيليكون بلون واحد.", "A one-colour silicone case."],
  ["clear-lens-protector", "camera", "حماية كاميرا شفافة", "Clear camera lens protector", 110, "حماية زجاجية شفافة لعدسة الكاميرا.", "A clear glass cover for the camera lens."],
  ["foldable-case", "foldables", "جراب لهاتف قابل للطي", "Foldable phone case", 380, "جراب من قطعتين لهاتف يُفتح كالكتاب.", "A two-piece case for a phone that opens like a book."],
  ["magnetic-case", "compact-phones", "جراب بحلقة مغناطيسية", "Magnetic ring case", 320, "جراب بحلقة مغناطيسية على الظهر.", "A case with a magnetic ring on the back."],
  ["leather-look-case", "large-phones", "جراب بمظهر الجلد", "Leather-look case", 340, "جراب بمظهر الجلد وحواف مخيطة.", "A leather-look case with stitched edges."],
  ["privacy-glass", "screen", "حماية شاشة للخصوصية", "Privacy screen protector", 190, "حماية شاشة زجاجية للخصوصية.", "A glass privacy screen protector."],
  ["clear-foldable-case", "foldables", "جراب شفاف لهاتف قابل للطي", "Clear foldable case", 300, "جراب شفاف من قطعتين.", "A clear two-piece case."],
  ["metal-rim-lens-protector", "camera", "حماية كاميرا بإطار معدني", "Metal-rim lens protector", 140, "حماية لعدسة الكاميرا بإطار معدني.", "A camera lens cover with a metal rim."],
  ["glitter-case", "compact-phones", "جراب بحبيبات لامعة", "Glitter case", 280, "جراب شفاف بداخله حبيبات لامعة.", "A clear case with glitter inside."],
  ["ring-stand", "grips", "حلقة وحامل للهاتف", "Phone ring stand", 90, "حلقة معدنية تدور وتصلح حاملًا.", "A turning metal ring that works as a stand."],
  ["flip-phone-case", "foldables", "جراب لهاتف بغطاء قلّاب", "Flip phone case", 260, "جراب لهاتف بغطاء قلّاب.", "A case for a flip phone."],
  ["matte-screen-protector", "screen", "حماية شاشة مطفية", "Matte screen protector", 160, "حماية شاشة بلمسة مطفية.", "A screen protector with a matte finish."],
  ["coloured-lens-protector", "camera", "حماية كاميرا ملوّنة", "Coloured lens protector", 130, "حماية لعدسة الكاميرا بحلقة ملوّنة.", "A camera lens cover with a coloured ring."],
  ["magnetic-grip-stand", "grips", "قبضة وحامل مغناطيسي", "Magnetic grip stand", 220, "قبضة مغناطيسية تُفتح حاملًا.", "A magnetic grip that opens into a stand."],
  ["beaded-strap", "straps", "علاقة هاتف من الخرز", "Beaded phone strap", 150, "علاقة قصيرة من الخرز الملوّن.", "A short strap of coloured beads."],
  ["crossbody-strap", "straps", "علاقة كتف طويلة", "Crossbody phone strap", 240, "علاقة طويلة من الحبل المجدول.", "A long braided cord strap."],
  ["phone-charm", "straps", "تعليقة هاتف", "Phone charm", 110, "تعليقة صغيرة بخرز وقلب من الأكريليك.", "A small charm with beads and an acrylic heart."],
];

const catalogue = demoStore({
  name: L("غلاف", "Ghilaf"),
  description: L("جرابات وحماية للشاشة والكاميرا، وعلاقات وقبضات للهاتف.", "Cases, screen and camera protectors, straps and grips."),
  categories: [
    ["large-phones", "جرابات الهواتف الكبيرة", "Cases for large phones", scene("tile-1")],
    ["compact-phones", "جرابات الهواتف الصغيرة", "Cases for compact phones", scene("tile-2")],
    ["foldables", "جرابات الهواتف القابلة للطي", "Cases for foldable phones", scene("tile-3")],
    // Straps are 4th, so the category row (the 4th category) fills for a store with four categories; each keeps its tile.
    ["straps", "علاقات وتعليقات", "Straps and charms", scene("tile-6")],
    ["screen", "حماية الشاشة", "Screen protectors", scene("tile-4")],
    ["camera", "حماية الكاميرا", "Camera lens protectors", scene("tile-5")],
    ["grips", "قبضات وحوامل", "Grips and stands", scene("tile-7")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
