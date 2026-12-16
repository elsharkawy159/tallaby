/**
 * Khayt's demo store and its own content (`khayt`, the `fabrics-sewing`
 * niche, native: no niche pack): a fabric shop of cotton and linen, chiffon,
 * satin and lining, threads, buttons and zips, and sewing tools.
 *
 * Photos: generated with Codex on 2026-12-16 from the `fabrics-sewing` brief
 * (`.editions-inbox/14-wave-14-new-niches/fabrics-sewing/codex/photo-brief.md`,
 * for `docs/systems/editions-photos.md`, Wave 14), in the theme's palette
 * (indigo, chalk blue, lavender, warm white, natural linen, a touch of pin
 * red). Checked by eye: no people, hands, mannequins or dress forms, no text,
 * labels or tape-measure numbers; the white poplin was made twice (the first
 * stack touched the frame's edge). Uploaded to `library-media/editions/fabrics-sewing/`
 * (`editionPhoto`). Slots: the hero collage's main photo is `scene-hero-tall`
 * (the tailor's table), its second photo the theme's own `scene-swatches`
 * (a board of pinned swatches, `photos.custom.swatches`); the categories'
 * photos are `scene-tile-1..4` in category order; the how-to-order band's
 * photo is `scene-banner` (the cutting table); the story is `scene-story`
 * (the shop counter); the About page is `scene-hero-wide` (the wall of bolts).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the fabrics and supplies, true for any
 * fabric shop. Whether a fabric is sold by the metre or by the piece is the
 * seller's to set on each product page, so the copy only says where to find
 * it and never promises a cut length, width or service. No ratings, counts or
 * services. No copy holds the theme's name («خيط»), which the Liquid checks
 * forbid in section settings: threads are «خيوط». No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

export const NICHE = "fabrics-sewing";
const photo = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Khayt's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("خامة ولون وطريقة بيع كل منتج في صفحته", "Each product's material, colour and unit are on its page")],
  hero: {
    alt: L("طاولة خياطة عليها أقمشة نيلية وبنفسجية ومقص ودبابيس وطباشير", "A tailor's table with indigo and lavender fabric, shears, pins and chalk"),
    eyebrow: L("قطن وكتان وشيفون وساتان", "Cotton, linen, chiffon and satin"),
    title: L("أقمشة ومستلزمات الخياطة", "Fabrics and sewing supplies"),
    line: L("أقمشة وخيوط وأزرار وسوست وأدوات خياطة في متجر واحد.", "Fabrics, threads, buttons, zips and sewing tools in one shop."),
    cta: L("تسوّق الأقمشة", "Shop fabrics"),
  },
  categories: {
    title: L("تسوّق حسب الخامة", "Shop by material"),
    line: L("أقمشة ومستلزمات وأدوات للخياطة.", "Fabrics, notions and sewing tools."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث الأقمشة والمستلزمات في المتجر.", "The newest fabrics and supplies in the shop."),
    },
  },
  features: {
    title: L("كيف تطلب القماش", "How to order fabric"),
    line: L("طريقة بيع كل قماش مذكورة في صفحته.", "Each fabric's page says how it is sold."),
    items: [
      { title: L("اختر القماش", "Choose the fabric"), line: L("حسب الخامة واللون.", "By material and colour.") },
      { title: L("راجع طريقة البيع", "Check how it is sold"), line: L("بالمتر أو بالقطعة، كما في صفحة المنتج.", "By the metre or by the piece, as its page says.") },
      { title: L("حدّد الكمية", "Set the quantity"), line: L("عدد الأمتار أو القطع التي تحتاجها.", "The metres or pieces you need.") },
      { title: L("أضف المستلزمات", "Add the notions"), line: L("خيوط وأزرار وسوست، ثم أكمل الطلب.", "Threads, buttons and zips, then check out.") },
    ],
  },
  banner: {
    alt: L("طاولة قص طويلة عليها قماش أزرق ممدود ومقص ودبابيس", "A long cutting table with blue fabric laid out, shears and pins"),
  },
  story: {
    alt: L("طاولة عرض خشبية عليها أقمشة مطوية وخلفها رف بكرات خيوط", "A wooden counter of folded fabrics with a rack of thread spools behind"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("الأقمشة ومستلزماتها في مكان واحد", "Fabrics and their supplies in one place"),
    text: L(
      "أقمشة قطن وكتان وشيفون وساتان وبطانة، مع الخيوط والأزرار والسوست وأدوات الخياطة، وخامة ولون كل منتج مذكوران في صفحته.",
      "Cotton, linen, chiffon, satin and lining fabrics, with the threads, buttons, zips and sewing tools to match, and each product's material and colour on its page.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  promises: { title: L("قبل أن تطلب", "Before you order") },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("الخامة واللون في صفحة كل منتج", "Material and colour on every product page") },
    { title: L("طريقة البيع", "How it is sold"), line: L("بالمتر أو بالقطعة كما في صفحة المنتج", "By the metre or by the piece, as its page says") },
    { title: L("كل ما تحتاجه", "All you need"), line: L("أقمشة وخيوط وأزرار وأدوات", "Fabrics, threads, buttons and tools") },
    { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي قماش قبل الطلب", "Ask us about any fabric before you order") },
  ],
  newsletter: {
    title: L("جديد الأقمشة", "New fabrics"),
    line: L("رسالة عن الأقمشة والمستلزمات الجديدة.", "A letter about new fabrics and supplies."),
  },
  footer: { line: L("أقمشة وخيوط وأزرار وسوست وأدوات خياطة.", "Fabrics, threads, buttons, zips and sewing tools.") },
  about: {
    title: L("أقمشة ومستلزمات الخياطة", "Fabrics and sewing supplies"),
    line: L("أقمشة وخيوط وأزرار وسوست وأدوات خياطة.", "Fabrics, threads, buttons, zips and sewing tools."),
    alt: L("جدار رفوف عليه لفائف أقمشة بألوان نيلية وزرقاء وبنفسجية وبيضاء", "A wall of shelves with bolts of fabric in indigo, blue, lavender and white"),
    text: L(
      "نجمع الأقمشة والخيوط والأزرار والسوست وأدوات الخياطة في متجر واحد.\nونذكر خامة ولون كل منتج وطريقة بيعه في صفحته، لتختار ما يناسبك.",
      "We bring fabrics, threads, buttons, zips and sewing tools together in one shop.\nEach product's page lists its material, colour and how it is sold, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قماش أو منتج.", "Ask us about any fabric or product."),
  },
  faq: {
    line: L("الأقمشة والطلبات.", "Fabrics and orders."),
    items: [
      { question: L("هل يُباع القماش بالمتر؟", "Is fabric sold by the metre?"), answer: L("صفحة كل منتج تذكر طريقة بيعه، بالمتر أو بالقطعة.", "Each product's page says how it is sold, by the metre or by the piece.") },
      { question: L("كيف أطلب أكثر من متر؟", "How do I order more than one metre?"), answer: L("إذا كان القماش يُباع بالمتر، اكتب عدد الأمتار في خانة الكمية.", "If a fabric is sold by the metre, enter the number of metres as the quantity.") },
      { question: L("أين أجد خامة القماش ولونه؟", "Where do I find a fabric's material and colour?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: { "swatches-alt": L("قطع صغيرة من أقمشة مختلفة مثبتة بالدبابيس على لوح من الكتان", "Small swatches of different fabrics pinned to a linen board") },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    story: scene("story"),
    banner: scene("banner"),
    about: scene("hero-wide"),
    custom: { swatches: scene("swatches") },
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/** Newest first, one of each category in turn: the main grid shows the first four, the library grid the next four. */
const pieces: Piece[] = [
  ["indigo-printed-cotton", "cotton-linen", "قماش قطن نيلي مطبوع", "Indigo printed cotton", 160, "قماش قطن نيلي بنقشة هندسية صغيرة بيضاء.", "Indigo cotton with a small white geometric print."],
  ["lavender-chiffon", "chiffon-satin", "قماش شيفون بنفسجي فاتح", "Lavender chiffon", 140, "قماش شيفون خفيف وشفاف بلون بنفسجي فاتح.", "A light, sheer chiffon in lavender."],
  ["sewing-thread-set", "threads-notions", "طقم خيوط خياطة", "Sewing thread set", 240, "اثنتا عشرة بكرة خيوط خياطة بألوان متنوعة.", "Twelve spools of sewing thread in assorted colours."],
  ["tailor-scissors", "sewing-tools", "مقص خياطة", "Tailor's shears", 420, "مقص خياطة طويل من الصلب بمقبض أسود.", "Long steel tailor's shears with black handles."],
  ["natural-linen-fabric", "cotton-linen", "قماش كتان طبيعي", "Natural linen fabric", 280, "قماش كتان بلونه الطبيعي وملمس واضح.", "Linen in its natural colour, with a visible texture."],
  ["navy-satin", "chiffon-satin", "قماش ساتان كحلي", "Navy satin", 190, "قماش ساتان كحلي بلمعة هادئة.", "Navy satin with a soft sheen."],
  ["invisible-zips", "threads-notions", "سوست مخفية", "Invisible zips", 60, "خمس سوست مخفية بألوان كحلي وبنفسجي وأبيض ورمادي وأسود.", "Five invisible zips in navy, lavender, white, grey and black."],
  ["pins-pincushion", "sewing-tools", "وسادة دبابيس مع دبابيس", "Pincushion with pins", 110, "وسادة دبابيس مستديرة بنفسجية مع دبابيس برؤوس زجاجية.", "A round lavender pincushion with glass-head pins."],
  ["white-cotton-poplin", "cotton-linen", "قماش بوبلين قطن أبيض", "White cotton poplin", 120, "قماش بوبلين قطن أبيض ناعم ومتماسك.", "Smooth, crisp white cotton poplin."],
  ["ivory-lining-fabric", "chiffon-satin", "قماش بطانة عاجي", "Ivory lining fabric", 75, "قماش بطانة ناعم بلون عاجي ولمعة خفيفة.", "Smooth ivory lining fabric with a light sheen."],
  ["shell-buttons", "threads-notions", "أزرار صدف", "Shell buttons", 90, "أزرار مستديرة من الصدف بمقاسين.", "Round mother-of-pearl buttons in two sizes."],
  ["tailor-chalk-set", "sewing-tools", "طباشير خياطة", "Tailor's chalk set", 55, "أربع قطع طباشير خياطة بالأبيض والأزرق والأحمر والأصفر.", "Four pieces of tailor's chalk in white, blue, red and yellow."],
];

const catalogue = demoStore({
  name: L("خيط", "Khayt"),
  description: L("أقمشة وخيوط وأزرار وسوست وأدوات خياطة.", "Fabrics, threads, buttons, zips and sewing tools."),
  categories: [
    ["cotton-linen", "قطن وكتان", "Cotton and linen", scene("tile-1")],
    ["chiffon-satin", "شيفون وساتان وبطانة", "Chiffon, satin and lining", scene("tile-2")],
    ["threads-notions", "خيوط وأزرار وسوست", "Threads, buttons and zips", scene("tile-3")],
    ["sewing-tools", "أدوات الخياطة", "Sewing tools", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
