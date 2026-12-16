/**
 * Alwan's demo store and its own content: Alwan, a shop of paints, brushes
 * and tools, canvases and paper, and drawing pencils, charcoal and markers.
 * The theme is native for the `art-supplies` niche (no pack): this content is
 * the niche's.
 *
 * Photos: generated with Codex on 2026-12-16 from the art-supplies brief
 * (`.editions-inbox/14-wave-14-new-niches/art-supplies/codex/photo-brief.md`,
 * for `docs/systems/editions-photos.md`, Wave 14), in the theme's palette
 * (white, violet-black, cobalt, cadmium yellow, warm paper), checked by eye
 * (no people or hands, no labels, colour names or numbers on tubes, pots or
 * markers, closed plain sketchbooks, canvases blank or loosely abstract) and
 * uploaded to library-media `editions/art-supplies/`. Twelve white 1:1
 * packshots (three per category) and eight scenes: the hero takes the tall
 * scene (one cobalt brushstroke on white paper), the about page the wide one
 * (the studio table), the tiles are the categories' images, the banner is the
 * swatch wall, the story the easel in a studio corner.
 *
 * `CONTENT` reaches the sections only through `BIND` (home.ts). Copy follows
 * the template-copywriter skill: about the products only, true for any art
 * supplies shop; no quality, safety or pigment claims (a seller writes those
 * on their own product pages), no service the seller may not offer.
 * `sold90` only orders the best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const NICHE = "art-supplies";
const photo = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Alwan's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("نوع ومقاس كل منتج في صفحته", "Every product's type and size are on its page")],
  hero: {
    alt: L("ضربة فرشاة زرقاء كبيرة على ورقة بيضاء وبجانبها فرشاة عريضة", "One big cobalt brushstroke on white paper beside a wide flat brush"),
    title: L("أدوات الرسم والتلوين", "Drawing and painting supplies"),
    line: L("أكريليك وجواش وفرش ولوحات وكراسات للطلاب والهواة والفنانين.", "Acrylics, gouache, brushes, canvases and sketchbooks for students, hobbyists and artists."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("من الأنابيب والفرش إلى اللوحات وأقلام الرسم.", "From tubes and brushes to canvases and pencils."),
  },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Most ordered"),
      line: L("أكثر أربعة منتجات يطلبها العملاء.", "The four products customers order most."),
    },
  },
  story: {
    alt: L("حامل رسم خشبي عليه لوحة بضربات فرشاة زرقاء وصفراء في ركن مرسم", "A wooden easel holding a canvas of cobalt and yellow brushstrokes in a studio corner"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("كل ما تحتاجه لتبدأ لوحتك", "Everything to start a painting"),
    text: L(
      "مواد التلوين والفرش واللوحات والكراسات وأقلام الرسم في متجر واحد، ونوع ومقاس كل منتج مذكوران في صفحته.",
      "Paints, brushes, canvases, sketchbooks and drawing pencils in one shop, with each product's type and size on its page.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  banner: {
    alt: L("صف طويل من بطاقات ملوّنة بالأزرق والأصفر والأحمر على حائط مرسم أبيض", "A long row of painted colour swatches on a white studio wall"),
    eyebrow: L("التلوين", "Painting"),
    title: L("أكريليك ومائي وجواش", "Acrylic, watercolour, gouache"),
    line: L("مواد تلوين في أنابيب وعلب وبرطمانات صغيرة.", "Paint in tubes, tins and small jars."),
    cta: L("تصفّح مواد التلوين", "Browse paints"),
  },
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن مواد الرسم الجديدة.", "A letter about new art supplies."),
  },
  footer: { line: L("مواد تلوين وفرش ولوحات وأقلام رسم.", "Paints, brushes, canvases and drawing tools.") },
  about: {
    title: L("أدوات الرسم والفنون", "Art supplies"),
    line: L("مواد تلوين وفرش ولوحات وأقلام رسم.", "Paints, brushes, canvases and drawing tools."),
    alt: L("طاولة مرسم بيضاء عليها لوحة فارغة وأنابيب تلوين وفرش في برطمان", "A white studio table with a blank canvas, paint tubes and brushes in a jar"),
    text: L(
      "نجمع مواد التلوين والفرش ولوحات الرسم والكراسات وأقلام الرسم في متجر واحد.\nونذكر نوع ومقاس كل منتج في صفحته، لتختار ما يناسب طريقتك في الرسم.",
      "We bring paints, brushes, canvases, sketchbooks and drawing pencils together in one shop.\nEach product's page lists its type and size, so you can choose what suits the way you work.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو عن طلب كمية كبيرة.", "Ask us about any product or a large order."),
  },
  faq: {
    line: L("المنتجات والطلبات.", "Products and orders."),
    items: [
      { question: L("أين أجد مقاس اللوحة أو نوع مادة التلوين؟", "Where do I find a canvas's size or a paint's type?"), answer: L("نوع ومقاس كل منتج مذكوران في صفحته.", "Each product's type and size are on its page.") },
      { question: L("هل يمكنني طلب كمية كبيرة لفصل أو ورشة؟", "Can I order a large quantity for a class or a workshop?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner"), about: scene("hero-wide") },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, sold90: number, detailAr: string, detailEn: string];
/**
 * Newest first. Best sellers (`sold90`): the main grid's four, then the library grid's next four, all from the
 * paints, brushes and drawing categories, so the carousel's canvases and paper (the 3rd category) repeat neither grid.
 */
const pieces: Piece[] = [
  ["acrylic-tube-set", "paints", "طقم ألوان أكريليك ٦ أنابيب", "Acrylic paint set, 6 tubes", 280, 400, "ستة أنابيب ألوان أكريليك: أزرق وأصفر وأحمر وأخضر وأبيض وأسود.", "Six tubes of acrylic paint: blue, yellow, red, green, white and black."],
  ["brush-set", "brushes-tools", "طقم فرش رسم ٨ قطع", "Paint brush set, 8 pieces", 220, 380, "ثماني فرش بمقابض خشب، مستديرة ومسطحة بمقاسات مختلفة.", "Eight brushes with wooden handles, round and flat, in graded sizes."],
  ["graphite-pencil-set", "drawing", "طقم أقلام رصاص للرسم", "Graphite drawing pencils, set of 12", 180, 360, "اثنا عشر قلم رصاص للرسم في علبة معدن.", "Twelve graphite drawing pencils in a metal tin."],
  ["watercolor-pan-tin", "paints", "علبة ألوان مائية ١٢ لونًا", "Watercolour tin, 12 pans", 350, 320, "علبة معدن فيها اثنا عشر لونًا مائيًا في أقراص صغيرة.", "A metal tin of twelve watercolour half-pans."],
  ["stretched-canvas", "canvas-paper", "لوحة رسم مشدودة على إطار", "Stretched canvas", 240, 90, "لوحة قماش بيضاء مشدودة على إطار خشب، جاهزة للرسم.", "A white canvas stretched on a wooden frame, ready to paint."],
  ["charcoal-sticks", "drawing", "طقم فحم رسم", "Drawing charcoal set", 95, 260, "أعواد فحم رفيعة وقطعتا فحم مضغوط للتظليل.", "Thin charcoal sticks and two compressed charcoal blocks for shading."],
  ["palette-knife-set", "brushes-tools", "طقم سكاكين رسم", "Palette knife set", 150, 200, "ثلاث سكاكين رسم من الصلب بمقابض خشب وبأشكال مختلفة.", "Three steel palette knives with wooden handles, in three blade shapes."],
  ["brush-marker-set", "drawing", "طقم أقلام ماركر بسن فرشاة", "Brush markers, 12 colours", 340, 180, "اثنا عشر قلم ماركر بطرفين، أحدهما بسن فرشاة.", "Twelve double-ended markers, one end a brush tip."],
  ["canvas-board-trio", "canvas-paper", "طقم ثلاث لوحات رسم مقوّاة", "Canvas boards, set of 3", 190, 70, "ثلاث لوحات رسم مقوّاة بثلاثة مقاسات.", "Three canvas boards in three sizes."],
  ["gouache-jar-set", "paints", "طقم ألوان جواش ٦ برطمانات", "Gouache paint set, 6 jars", 260, 150, "ستة برطمانات زجاج صغيرة من ألوان الجواش.", "Six small glass jars of gouache paint."],
  ["wooden-palette", "brushes-tools", "لوح خشب لخلط الألوان", "Wooden mixing palette", 120, 120, "لوح خشب بيضاوي لخلط الألوان، بفتحة للإبهام.", "An oval wooden palette for mixing paint, with a thumb hole."],
  ["hardcover-sketchbook", "canvas-paper", "كراسة رسم بغلاف مقوّى", "Hardcover sketchbook", 210, 60, "كراسة رسم مقاس A4 بغلاف قماش أزرق وشريط مطاط.", "An A4 sketchbook with a blue cloth cover and an elastic band."],
];

const catalogue = demoStore({
  name: L("ألوان", "Alwan"),
  description: L("مواد تلوين وفرش ولوحات وأقلام رسم.", "Paints, brushes, canvases and drawing tools."),
  categories: [
    ["paints", "الألوان", "Paints", scene("tile-1")],
    ["brushes-tools", "الفرش والأدوات", "Brushes and tools", scene("tile-2")],
    ["canvas-paper", "لوحات وكراسات رسم", "Canvases and sketchbooks", scene("tile-3")],
    ["drawing", "أقلام وفحم الرسم", "Pencils, charcoal and markers", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, sold90, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), sold90, isFeatured: category === "canvas-paper" },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
