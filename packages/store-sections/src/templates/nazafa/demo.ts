/**
 * Nazafa's demo store and its own content: Nazafa, a shop of household
 * cleaners, mops and laundry care. The theme is native for the
 * `home-cleaning` niche (no pack): this content is the niche's.
 *
 * Photos: generated with Codex on 2026-12-16 from the home-cleaning brief of
 * `docs/systems/editions-photos.md` (Wave 14), in the theme's palette (aqua
 * white, teal, mint, a little lemon), checked by eye (no people or hands, no
 * words, labels, warning symbols or logos on any bottle) and uploaded to
 * library-media `editions/home-cleaning/`. Twelve white 1:1 packshots (three
 * per category) and ten scenes: the slideshow takes three wide rooms (the
 * laundry room `scene-hero-wide`, the kitchen sink `scene-slide-1`, the
 * hallway floor `scene-slide-2`; the two slide scenes are this theme's
 * additions to the brief's eight), the tiles are the categories' images, the
 * restock list sits beside the long shelf of bottles (`scene-banner`), the
 * story is the shop's store room and the About page takes the tall counter
 * shot (`scene-hero-tall`).
 *
 * `CONTENT` reaches the sections only through `BIND` (home.ts). Copy follows
 * the template-copywriter skill: about the products only; no cleaning or
 * safety claims ("kills germs", "safe for children"), no eco or other
 * certifications, no scent promises beyond a product's name; family sizes
 * and refills appear only as product names the seller can edit. `sold90`
 * only orders the best sellers; it is never shown.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const NICHE = "home-cleaning";
const photo = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Nazafa's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("الحجم والكمية في صفحة كل منتج", "Every product's size is on its page")],
  // The slides' links, in order: the hero (laundry), then the kitchen and the floors.
  nav: [
    { label: L("الغسيل", "Laundry"), href: search("غسيل") },
    { label: L("المطبخ", "Kitchen"), href: search("مطبخ") },
    { label: L("الأرضيات", "Floors"), href: search("أرضيات") },
  ],
  hero: {
    alt: L("غرفة غسيل بيضاء فيها غسالة وزجاجة منظف وسلة مناشف مطوية", "A white laundry room with a washing machine, a detergent bottle and a basket of folded towels"),
    eyebrow: L("الغسيل", "Laundry"),
    title: L("منظفات الغسيل والمنعمات", "Laundry detergents and softeners"),
    line: L("سائل ومسحوق ومنعم أقمشة بأحجام للعائلة.", "Liquid, powder and fabric softener in family sizes."),
    cta: L("تسوّق الغسيل", "Shop laundry"),
  },
  slides: [
    {
      alt: L("حوض مطبخ أبيض بجانبه سائل أطباق وإسفنج وبخاخ تنظيف", "A white kitchen sink with dish soap, sponges and a cleaning spray"),
      eyebrow: L("المطبخ", "Kitchen"),
      title: L("للأطباق وأسطح المطبخ", "For dishes and kitchen surfaces"),
      line: L("سائل أطباق وبخاخات وإسفنج.", "Dish soap, sprays and sponges."),
      cta: L("تسوّق المطبخ", "Shop kitchen"),
    },
    {
      alt: L("ممسحة دوارة وجردل وزجاجة منظف أرضيات في ممر مضيء", "A spin mop, a bucket and a floor cleaner in a bright hallway"),
      eyebrow: L("الأرضيات", "Floors"),
      title: L("منظفات وممسحات للأرضيات", "Floor cleaners and mops"),
      line: L("منظفات أرضيات وممسحات وفوط تنظيف.", "Floor cleaners, mops and cleaning cloths."),
      cta: L("تسوّق الأرضيات", "Shop floors"),
    },
  ],
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("الغسيل والمطبخ والأرضيات والأدوات.", "Laundry, kitchen, floors and tools."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث المنظفات والأدوات في المتجر.", "The newest cleaners and tools in the shop."),
    },
  },
  banner: {
    alt: L("رف خشبي طويل عليه زجاجات وبخاخات تنظيف بألوان هادئة", "A long wooden shelf of cleaning bottles and sprays in calm colours"),
    eyebrow: L("الأكثر طلبًا", "Most ordered"),
    title: L("أضف ما تحتاجه بسرعة", "Restock in a tap"),
    line: L("المنتجات التي يطلبها العملاء أكثر، كل منها بزر.", "The products customers order most, each with its own button."),
    cta: L("كل الأكثر طلبًا", "All best sellers"),
  },
  story: {
    alt: L("رفوف بيضاء مرتبة عليها زجاجات وعلب وفوط تنظيف", "Tidy white shelves of bottles, boxes and cleaning cloths"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("منظفات البيت في مكان واحد", "Home cleaning in one place"),
    text: L(
      "منظفات الغسيل والمطبخ والأرضيات وأدوات التنظيف، والحجم والاستخدام مذكوران في صفحة كل منتج.",
      "Laundry, kitchen and floor cleaners and cleaning tools, with each product's size and use on its page.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("الحجم وطريقة الاستخدام في صفحة كل منتج", "Size and how to use it on every product page") },
    { title: L("لكل ركن في البيت", "For every room"), line: L("للغسيل والمطبخ والأرضيات والحمام", "For laundry, the kitchen, floors and the bathroom") },
    { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي منتج قبل الطلب", "Ask us about any product before you order") },
  ],
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن المنتجات الجديدة والأحجام الجديدة.", "A letter about new products and new sizes."),
  },
  footer: { line: L("منظفات الغسيل والمطبخ والأرضيات وأدوات التنظيف.", "Laundry, kitchen and floor cleaners and cleaning tools.") },
  about: {
    title: L("منظفات وأدوات للبيت", "Cleaners and tools for the home"),
    line: L("منظفات الغسيل والمطبخ والأرضيات وأدوات التنظيف.", "Laundry, kitchen and floor cleaners and cleaning tools."),
    alt: L("بخاخ أبيض وفوط تنظيف مطوية على سطح بلاط فاتح", "A white spray bottle and folded cleaning cloths on a pale tiled counter"),
    text: L(
      "نجمع منظفات الغسيل والمطبخ والأرضيات وأدوات التنظيف في متجر واحد.\nونذكر حجم كل منتج وطريقة استخدامه في صفحته، لتطلب ما يحتاجه البيت بسرعة.",
      "We bring laundry, kitchen and floor cleaners and cleaning tools together in one shop.\nEach product's page lists its size and how to use it, so you can restock quickly.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو عن طلب كمية كبيرة.", "Ask us about any product or a large order."),
  },
  faq: {
    line: L("المنتجات والطلبات.", "Products and orders."),
    items: [
      { question: L("أين أجد حجم المنتج وطريقة استخدامه؟", "Where do I find a product's size and how to use it?"), answer: L("حجم كل منتج وطريقة استخدامه مذكوران في صفحته.", "Each product's size and use are on its page.") },
      { question: L("هل يمكنني طلب كمية كبيرة؟", "Can I order a large quantity?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: scene("hero-wide") },
    slides: [scene("slide-1"), scene("slide-2")],
    story: scene("story"),
    banner: scene("banner"),
    about: scene("hero-tall"),
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, sold90: number, detailAr: string, detailEn: string];
/**
 * Newest first. The four newest (one per category) fill the main grid; the best sellers (`sold90`) fill the restock
 * list (the next four, one per category) and the library grid (the last four).
 */
const pieces: Piece[] = [
  ["fabric-softener-bottle", "laundry", "منعم أقمشة ٢ لتر", "Fabric softener, 2 L", 185, 90, "منعم أقمشة سائل في زجاجة بلون النعناع.", "A liquid fabric softener in a mint bottle."],
  ["kitchen-trigger-spray", "kitchen", "بخاخ تنظيف المطبخ", "Kitchen cleaning spray", 110, 80, "بخاخ لأسطح المطبخ بزناد سهل الضغط.", "A spray for kitchen surfaces with an easy trigger."],
  ["spin-mop-bucket", "floors", "ممسحة دوارة مع جردل", "Spin mop and bucket", 650, 70, "ممسحة دوارة برأس قابل للتغيير وجردل بسلة عصر.", "A spin mop with a replaceable head and a bucket with a wringer basket."],
  ["cleaning-caddy", "tools", "سلة أدوات التنظيف", "Cleaning caddy", 240, 60, "سلة بمقبض تحمل الفرش والبخاخات والفوط في مكان واحد.", "A caddy with a handle that keeps brushes, sprays and cloths together."],
  ["laundry-detergent-bottle", "laundry", "منظف غسيل سائل ٣ لتر", "Liquid laundry detergent, 3 L", 320, 500, "منظف غسيل سائل في زجاجة كبيرة بمقبض.", "Liquid laundry detergent in a large bottle with a handle."],
  ["dish-soap-pump", "kitchen", "سائل أطباق بمضخة", "Dish soap pump bottle", 95, 480, "سائل غسيل أطباق في زجاجة شفافة بمضخة.", "Dish soap in a clear pump bottle."],
  ["lemon-floor-cleaner", "floors", "منظف أرضيات برائحة الليمون ٣ لتر", "Lemon floor cleaner, 3 L", 210, 460, "منظف أرضيات سائل برائحة الليمون في زجاجة كبيرة.", "A lemon-scented liquid floor cleaner in a large bottle."],
  ["air-freshener-spray", "tools", "معطر جو بخاخ", "Air freshener spray", 85, 440, "معطر جو في عبوة بخاخ.", "An air freshener in a spray can."],
  ["laundry-powder-tub", "laundry", "مسحوق غسيل ٤ كجم", "Laundry powder, 4 kg", 380, 300, "مسحوق غسيل في علبة كبيرة بغطاء ومعلقة.", "Laundry powder in a large tub with a lid and a scoop."],
  ["kitchen-sponges", "kitchen", "إسفنج مطبخ ٤ قطع", "Kitchen sponges, pack of 4", 60, 280, "إسفنج للأطباق بوجه خشن ووجه ناعم.", "Dish sponges with a scrub side and a soft side."],
  ["microfiber-cloths", "floors", "فوط تنظيف ٤ قطع", "Cleaning cloths, pack of 4", 120, 260, "فوط تنظيف من الألياف الدقيقة بأربعة ألوان.", "Microfibre cleaning cloths in four colours."],
  ["toilet-brush-holder", "tools", "فرشاة حمام مع حامل", "Toilet brush with holder", 130, 240, "فرشاة حمام بيضاء في حامل مستدير.", "A white toilet brush in a round holder."],
];

const catalogue = demoStore({
  name: L("نضافة", "Nazafa"),
  description: L("منظفات الغسيل والمطبخ والأرضيات وأدوات التنظيف.", "Laundry, kitchen and floor cleaners and cleaning tools."),
  categories: [
    ["laundry", "الغسيل", "Laundry", scene("tile-1")],
    ["kitchen", "المطبخ والأطباق", "Kitchen and dishes", scene("tile-2")],
    ["floors", "الأرضيات والأسطح", "Floors and surfaces", scene("tile-3")],
    ["tools", "الأدوات ومعطرات الجو", "Tools and air fresheners", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, sold90, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), sold90, isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
