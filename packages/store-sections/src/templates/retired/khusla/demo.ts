/**
 * Khusla's demo store and its own content (`khusla`, an alternate template of
 * the `haircare` niche: shampoos, conditioners, hair masks, styling, oils and
 * serums, and hair tools; no niche pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/haircare-khusla/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (lacquer blue,
 * porcelain, mist, slate, with clear glass, white and pale sky). Packshots are
 * white 1:1 on one seamless white paper, shown whole on the 3:4 stage
 * (`STAGE_PAPER`, contain). They go to
 * `library-media/editions/haircare-khusla/` (`editionPhoto`), never shared
 * with Sage, the niche's primary. Check each by eye before upload: no people,
 * hair on heads, hands or other body parts, no text, labels or logos.
 * Slots: the hero is `scene-hero-wide-2` (the tile ledge; the first make was off-centre), its two side photos
 * `scene-hero-tile-1` and `-2`; the categories' photos are `scene-tile-1..6`
 * in category order; the routine's four steps are `scene-step-1..4`
 * (textures: lather, conditioner, mask, styling cream); the banner is
 * `scene-banner` (the glass shelf); the About page is `scene-hero-tall`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the products, true for any hair care shop,
 * simple MSA. It claims no result (no repair, growth, hair loss or shine
 * promise), names no ingredient benefit, and holds no rating, count, service,
 * delivery or return term. No copy holds the theme's name («خصلة»), which the
 * Liquid checks forbid in section settings. No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "haircare-khusla";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** Khusla's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("شامبو وبلسم وماسكات وزيوت للشعر", "Shampoo, conditioner, masks and hair oils")],
  hero: {
    alt: L(
      "عبوات شامبو وبلسم بلا ملصقات على رف من البلاط الأزرق الفاتح عليه قطرات ماء",
      "Unlabelled shampoo and conditioner bottles on a pale blue tile ledge with drops of water",
    ),
    title: L("عناية بالشعر خطوة بخطوة", "Hair care, step by step"),
    line: L("شامبو وبلسم وماسكات وزيوت، وأدوات للتصفيف.", "Shampoo, conditioner, masks and oils, and tools for styling."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب المنتج", "Shop by product"),
    line: L("من الغسل إلى التصفيف.", "From washing to styling."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث منتجات العناية بالشعر في المتجر.", "The newest hair care in the shop."),
    },
  },
  features: {
    eyebrow: L("الروتين", "The routine"),
    title: L("أربع خطوات للعناية بالشعر", "Four steps of hair care"),
    line: L("اختر منتج كل خطوة من قسمه.", "Pick each step's product from its category."),
    items: [
      { title: L("الغسل", "Wash"), line: L("شامبو للاستخدام اليومي أو منظّف عميق أو شامبو صلب.", "A daily, clarifying or bar shampoo.") },
      { title: L("البلسم", "Condition"), line: L("بلسم يُشطف بعد الغسل، أو بلسم يُترك على الشعر.", "A rinse-out conditioner, or a leave-in.") },
      { title: L("الماسك", "Mask"), line: L("ماسكات كريمية في برطمانات وأنابيب.", "Cream masks in jars and tubes.") },
      { title: L("التصفيف", "Style"), line: L("كريمات وجل وبخاخات للتصفيف.", "Creams, gels and sprays for styling.") },
    ],
  },
  banner: {
    alt: L(
      "رف زجاجي عليه عبوات زيت بقطّارة وعبوات سيروم بمضخة أمام بلاط أزرق فاتح",
      "A glass shelf of dropper bottles and pump bottles in front of pale blue tiles",
    ),
    title: L("زيوت وسيروم للشعر", "Hair oils and serums"),
    line: L("زيوت في عبوات بقطّارة، وسيروم في عبوات بمضخة.", "Oils in dropper bottles, serums in pump bottles."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L(
      "رف حمّام من البلاط الأزرق الفاتح عليه عبوات شامبو وبلسم ومشط وفرشاة",
      "A pale blue tiled bathroom shelf with shampoo and conditioner bottles, a comb and a brush",
    ),
  },
  newsletter: {
    title: L("جديد العناية بالشعر", "New in hair care"),
    line: L("رسالة عند وصول منتجات جديدة إلى المتجر.", "A letter when new products arrive in the shop."),
  },
  footer: { line: L("شامبو وبلسم وماسكات وزيوت وأدوات للشعر.", "Shampoo, conditioner, masks, oils and hair tools.") },
  about: {
    title: L("منتجات العناية بالشعر", "Hair care products"),
    line: L("من الغسل إلى التصفيف.", "From washing to styling."),
    alt: L(
      "رف حمّام من البلاط الأزرق الفاتح عليه عبوات شامبو وبلسم ومشط وفرشاة",
      "A pale blue tiled bathroom shelf with shampoo and conditioner bottles, a comb and a brush",
    ),
    text: L(
      "نختار الشامبو والبلسم والماسكات والزيوت وأدوات الشعر للاستخدام اليومي.\nوتجد في صفحة كل منتج وصفه وطريقة استخدامه، لتختار ما يناسب شعرك.",
      "We choose shampoo, conditioner, masks, oils and hair tools for everyday use.\nEach product's page has its description and how to use it, so you can choose what suits your hair.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج.", "Ask us about any product."),
  },
  faq: {
    line: L("المنتجات والاستخدام والطلبات.", "Products, use and orders."),
    items: [
      { question: L("كيف أختار المنتج المناسب لشعري؟", "How do I choose the right product for my hair?"), answer: L("اقرأ وصف كل منتج في صفحته، وتواصل معنا إذا احتجت إلى مساعدة.", "Read each product's description on its page, and contact us if you need help.") },
      { question: L("أين أجد طريقة الاستخدام؟", "Where do I find how to use a product?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("أين أجد مكوّنات المنتج؟", "Where do I find a product's ingredients?"), answer: L("في صفحة كل منتج، كما يكتبها المتجر.", "On each product's page, as the shop lists them.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "hero-tile-1-alt": L("فرشاة شعر بمقبض خشبي ومشط على منشفة زرقاء فاتحة مطوية", "A wooden paddle brush and a comb on a folded pale blue towel"),
    "hero-tile-2-alt": L("برطمان ماسك شعر مفتوح على بلاط أبيض مبلل", "An open jar of hair mask on wet white tiles"),
    "routine-cta": L("تسوّق", "Shop"),
    "types-title": L("حسب نوع الشعر", "By hair type"),
  },
  photos: {
    hero: { wide: scene("hero-wide-2"), tall: scene("hero-tall") },
    banner: scene("banner"),
    story: scene("hero-tall"),
    about: scene("hero-tall"),
    features: [scene("step-1"), scene("step-2"), scene("step-3"), scene("step-4")],
    custom: { "hero-tile-1": scene("hero-tile-1"), "hero-tile-2": scene("hero-tile-2") },
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a styling product; the styling products come last,
 * so the category row (the 4th category, the routine's last step) repeats
 * none of the two grids.
 */
const items: Item[] = [
  ["daily-shampoo", "shampoo", "شامبو للاستخدام اليومي", "Daily shampoo", 240, "شامبو سائل في عبوة بغطاء قلاب.", "A liquid shampoo in a flip-cap bottle."],
  ["cream-hair-mask", "masks", "ماسك شعر كريمي", "Cream hair mask", 320, "ماسك كريمي في برطمان بغطاء.", "A cream mask in a lidded jar."],
  ["hair-oil", "oils", "زيت للشعر", "Hair oil", 340, "زيت للشعر في عبوة زجاجية بقطّارة.", "A hair oil in a glass dropper bottle."],
  ["daily-conditioner", "conditioner", "بلسم للاستخدام اليومي", "Daily conditioner", 250, "بلسم يُشطف بعد الغسل، في عبوة بغطاء قلاب.", "A rinse-out conditioner in a flip-cap bottle."],
  ["hair-serum", "oils", "سيروم للشعر", "Hair serum", 360, "سيروم للشعر في عبوة بمضخة.", "A hair serum in a pump bottle."],
  ["shampoo-bar", "shampoo", "شامبو صلب", "Shampoo bar", 190, "قطعة شامبو صلبة في علبة معدنية.", "A solid shampoo bar in a metal tin."],
  ["shea-hair-mask", "masks", "ماسك شعر بزبدة الشيا", "Shea butter hair mask", 340, "ماسك بزبدة الشيا في برطمان زجاجي.", "A shea butter mask in a glass jar."],
  ["satin-bonnet", "tools", "غطاء شعر من الساتان", "Satin bonnet", 150, "غطاء شعر من الساتان بحافة مطاطية.", "A satin bonnet with an elastic edge."],
  ["detangling-conditioner", "conditioner", "بلسم لفك التشابك", "Detangling conditioner", 290, "بلسم في عبوة بمضخة.", "A conditioner in a pump bottle."],
  ["clarifying-shampoo", "shampoo", "شامبو منظّف عميق", "Clarifying shampoo", 280, "شامبو منظّف عميق في عبوة طويلة.", "A clarifying shampoo in a tall bottle."],
  ["leave-in-conditioner", "conditioner", "بلسم يُترك على الشعر", "Leave-in conditioner", 270, "بلسم بخاخ يُترك على الشعر بعد الغسل.", "A spray conditioner left in after washing."],
  ["overnight-hair-mask", "masks", "ماسك ليلي للشعر", "Overnight hair mask", 300, "ماسك خفيف في أنبوب.", "A light mask in a tube."],
  ["argan-oil", "oils", "زيت الأرغان", "Argan oil", 380, "زيت الأرغان في زجاجة صغيرة.", "Argan oil in a small glass bottle."],
  ["paddle-brush", "tools", "فرشاة شعر عريضة", "Paddle brush", 210, "فرشاة شعر عريضة بمقبض خشبي.", "A wide paddle brush with a wooden handle."],
  ["wide-tooth-comb", "tools", "مشط بأسنان عريضة", "Wide-tooth comb", 90, "مشط بأسنان عريضة.", "A wide-tooth comb."],
  ["curl-cream", "styling", "كريم للشعر المجعّد", "Curl cream", 260, "كريم تصفيف للشعر المجعّد في أنبوب.", "A styling cream for curly hair, in a tube."],
  ["styling-gel", "styling", "جل تصفيف", "Styling gel", 180, "جل تصفيف شفاف في برطمان.", "A clear styling gel in a jar."],
  ["sea-salt-spray", "styling", "بخاخ ملح البحر", "Sea salt spray", 230, "بخاخ تصفيف بملح البحر.", "A styling spray with sea salt."],
];

const catalogue = demoStore({
  name: L("خصلة", "Khusla"),
  description: L("شامبو وبلسم وماسكات وزيوت وأدوات للشعر.", "Shampoo, conditioner, masks, oils and hair tools."),
  categories: [
    ["shampoo", "شامبو", "Shampoo", scene("tile-1")],
    ["conditioner", "بلسم", "Conditioner", scene("tile-2")],
    ["masks", "ماسكات الشعر", "Hair masks", scene("tile-3")],
    ["styling", "منتجات التصفيف", "Styling", scene("tile-4")],
    ["oils", "زيوت وسيروم", "Oils and serums", scene("tile-5")],
    ["tools", "أدوات الشعر", "Hair tools", scene("tile-6")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
