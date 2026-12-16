/**
 * Safi's demo store and its own content: a shop of filter jugs and bottles,
 * tap and shower filters, under-sink systems and spare cartridges. The theme
 * is native for the `water-filters` niche (no pack): this content is the
 * niche's.
 *
 * Photos: generated with Codex on 2026-12-16 from the water-filters brief
 * (`.editions-inbox/14-wave-14-new-niches/water-filters/codex/photo-brief.md`,
 * for `docs/systems/editions-photos.md`, Wave 14), in the theme's palette
 * (pale sky, water blue, chrome, clear glass), checked by eye (no people or
 * hands, no labels, numbers, stage marks, gauges or certification marks) and
 * uploaded to library-media `editions/water-filters/`. Twelve white 1:1
 * packshots (three per category) and eight scenes: the hero's panel takes the
 * tall scene (one glass of water at a sunny window), the about page the wide
 * one (a glass and a jug on the counter), the tiles are the categories'
 * images, the banner (a long counter with a carafe and a jug) sits on the
 * soft band, the story is a small shop's shelves.
 *
 * `CONTENT` reaches the sections only through `BIND` (home.ts). Copy follows
 * the template-copywriter skill and the spec: about the products, the spare
 * parts and the shop only; no health, purity or performance claim (nothing a
 * filter "removes", no percentages, stage counts as benefits, certifications
 * or water figures), no installation or other service the seller may not
 * offer. The theme's Arabic name (a common word) appears in no setting.
 * `sold90` only orders the best sellers; it is never shown.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const NICHE = "water-filters";
const photo = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Safi's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("مقاس الوصلة ونوع الشمعة في صفحة كل منتج", "Fitting size and cartridge type on every product page")],
  hero: {
    alt: L("كوب ماء زجاجي على رخامة فاتحة بجانب نافذة مشمسة، وخلفه صنبور كروم ونظام فلترة", "A glass of water on a pale stone counter by a sunny window, a chrome faucet and a filter system behind it"),
    eyebrow: L("للمطبخ والبيت", "For the kitchen and the home"),
    title: L("فلاتر مياه وشمعات غيار", "Water filters and spare cartridges"),
    line: L("أباريق فلترة وفلاتر صنبور ودش وأنظمة أسفل الحوض وشمعات غيار.", "Filter jugs, tap and shower filters, under-sink systems and spare cartridges."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب النوع", "Shop by type"),
    line: L("أباريق وفلاتر صنبور وأنظمة أسفل الحوض وشمعات.", "Jugs, tap filters, under-sink systems and cartridges."),
  },
  products: {
    primary: {
      title: L("الأكثر اختيارًا", "Most chosen"),
      line: L("أكثر أربعة منتجات يطلبها العملاء.", "The four products customers order most."),
    },
  },
  banner: {
    alt: L("رخامة مطبخ بيضاء طويلة عليها دورق ماء زجاجي وإبريق فلتر", "A long white kitchen counter with a glass carafe of water and a filter jug"),
    eyebrow: L("لكل مطبخ", "For every kitchen"),
    title: L("إبريق أو صنبور أو حوض", "A jug, a tap or the sink"),
    line: L("إبريق على الطاولة، أو فلتر على الصنبور، أو نظام أسفل الحوض.", "A jug on the table, a filter on the tap or a system under the sink."),
    cta: L("تصفّح الفلاتر", "Browse filters"),
  },
  story: {
    alt: L("رفوف بيضاء في متجر صغير عليها أباريق فلترة وحاويات فلاتر وشمعات غيار", "White shelves in a small shop with filter jugs, filter housings and spare cartridges"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("الفلتر وقطع غياره في مكان واحد", "Filters and their spare parts in one place"),
    text: L(
      "أباريق فلترة وفلاتر صنبور ودش وأنظمة أسفل الحوض، ومعها شمعات الغيار. مقاس الوصلة ونوع الشمعة مذكوران في صفحة كل منتج.",
      "Filter jugs, tap and shower filters and under-sink systems, with their spare cartridges. Each product's page lists its fitting size and cartridge type.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  promises: { title: L("قبل أن تطلب", "Before you order") },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("المقاس ونوع الوصلة في صفحة كل منتج", "Size and fitting type on every product page") },
    { title: L("شمعات الغيار هنا", "Spare cartridges here"), line: L("شمعات غيار للأباريق والفلاتر والأنظمة", "Cartridges for jugs, filters and systems") },
    { title: L("صورة لكل منتج", "A photo of every product"), line: L("صورة واضحة لكل منتج قبل الطلب", "A clear photo of every product before you order") },
    { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن الشمعة المناسبة لفلترك", "Ask us which cartridge fits your filter") },
  ],
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن المنتجات الجديدة وشمعات الغيار.", "A letter about new products and spare cartridges."),
  },
  footer: { line: L("فلاتر مياه وشمعات غيار للمطبخ والبيت.", "Water filters and spare cartridges for the kitchen and the home.") },
  about: {
    title: L("فلاتر المياه وقطع غيارها", "Water filters and their spare parts"),
    line: L("أباريق وفلاتر صنبور ودش وأنظمة أسفل الحوض وشمعات غيار.", "Jugs, tap and shower filters, under-sink systems and spare cartridges."),
    alt: L("كوب ماء وإبريق فلتر على رخامة مطبخ بيضاء بجانب نافذة", "A glass of water and a filter jug on a white kitchen counter by a window"),
    text: L(
      "نجمع أباريق الفلترة وفلاتر الصنبور والدش وأنظمة أسفل الحوض وشمعات الغيار في متجر واحد.\nونذكر مقاس الوصلة ونوع الشمعة في صفحة كل منتج، لتختار الفلتر وقطع غياره بسهولة.",
      "We bring filter jugs, tap and shower filters, under-sink systems and spare cartridges together in one shop.\nEach product's page lists its fitting size and cartridge type, so choosing a filter and its spare parts is easy.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو عن الشمعة المناسبة لفلترك.", "Ask us about any product or which cartridge fits your filter."),
  },
  faq: {
    line: L("المنتجات وقطع الغيار والطلبات.", "Products, spare parts and orders."),
    items: [
      { question: L("كيف أعرف الشمعة المناسبة لفلتري؟", "How do I find the right cartridge for my filter?"), answer: L("نوع الشمعة ومقاسها مذكوران في صفحة كل منتج، ويمكنك أن تسألنا قبل الطلب.", "Each product's page lists its cartridge type and size, and you can ask us before you order.") },
      { question: L("أين أجد مقاس وصلة فلتر الصنبور؟", "Where do I find a tap filter's fitting size?"), answer: L("مقاس الوصلة مذكور في صفحة كل فلتر.", "The fitting size is on each filter's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner"), about: scene("hero-wide") },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, sold90: number, detailAr: string, detailEn: string];
/** Newest first. Best sellers (`sold90`): one of each category in the main grid, the next one of each in the library grid. */
const pieces: Piece[] = [
  ["filter-jug-clear", "jugs-bottles", "إبريق فلترة شفاف", "Clear filter jug", 650, 400, "إبريق شفاف بغطاء أبيض وشمعة فلتر في الخزان العلوي.", "A clear jug with a white lid and a filter cartridge in the top reservoir."],
  ["tap-filter-chrome", "tap-shower", "فلتر صنبور كروم", "Chrome tap filter", 450, 380, "فلتر صغير بلون الكروم والأبيض يُركّب على الصنبور، ومعه حلقة توصيل.", "A small chrome and white filter that fits on the tap, with an adapter ring."],
  ["under-sink-housings", "under-sink", "نظام أسفل الحوض بثلاث حاويات", "Three-housing under-sink system", 3800, 360, "ثلاث حاويات شفافة على حامل معدني أبيض، بداخلها شمعات بيضاء ووصلات بيضاء.", "Three clear housings on a white metal bracket, with white cartridges and white push-fit tubes."],
  ["sediment-cartridge", "cartridges", "شمعة رواسب", "Sediment cartridge", 90, 340, "شمعة أسطوانية بيضاء لحاويات أنظمة أسفل الحوض.", "A white cylindrical cartridge for under-sink housings."],
  ["glass-filter-carafe", "jugs-bottles", "دورق زجاج بفلتر", "Glass filter carafe", 780, 260, "دورق طويل من الزجاج الشفاف بقمع فلتر أبيض في عنقه.", "A tall clear glass carafe with a white filter funnel in its neck."],
  ["shower-filter", "tap-shower", "فلتر دش", "Shower filter", 550, 240, "أسطوانة رفيعة من الكروم المطفي بطرفين مسننين، تُركّب بين الخرطوم ورأس الدش.", "A slim brushed-chrome cylinder with threaded ends that fits between the hose and the shower head."],
  ["drinking-water-faucet", "under-sink", "صنبور مياه الشرب", "Drinking-water faucet", 650, 220, "صنبور رفيع من الكروم المطفي بعنق مقوّس طويل ومقبض صغير.", "A slim brushed-chrome faucet with a tall curved spout and a small lever."],
  ["carbon-block-cartridge", "cartridges", "شمعة كربون", "Carbon block cartridge", 180, 200, "شمعة رمادية داكنة بغطاءين أبيضين لحاويات أنظمة أسفل الحوض.", "A dark grey cartridge with white end caps for under-sink housings."],
  ["filter-bottle", "jugs-bottles", "زجاجة بفلتر", "Filter bottle", 350, 120, "زجاجة زرقاء فاتحة بغطاء أبيض وأنبوب فلتر بداخلها.", "A pale blue bottle with a white flip cap and a filter tube inside."],
  ["countertop-filter", "tap-shower", "فلتر فوق الرخامة", "Countertop filter", 1450, 100, "حاوية فلتر بيضاء توضع على الرخامة، بصنبور كروم قصير وخرطوم شفاف.", "A white filter housing for the counter, with a short chrome spout and a clear hose."],
  ["under-sink-tank-unit", "under-sink", "نظام أسفل الحوض بخزان", "Under-sink unit with tank", 5200, 80, "حاويتان بيضاوان على حامل بجانب خزان أبيض صغير، توصلهما أنابيب بيضاء.", "Two white housings on a bracket beside a small white tank, joined by white tubes."],
  ["jug-cartridge-trio", "cartridges", "ثلاث شمعات للإبريق", "Jug cartridges, set of three", 420, 60, "ثلاث شمعات بيضاء لأباريق الفلترة.", "Three white cartridges for filter jugs."],
];

const catalogue = demoStore({
  name: L("صافي", "Safi"),
  description: L("فلاتر مياه وشمعات غيار للمطبخ والبيت.", "Water filters and spare cartridges for the kitchen and the home."),
  categories: [
    ["jugs-bottles", "أباريق وزجاجات الفلترة", "Filter jugs and bottles", scene("tile-1")],
    ["tap-shower", "فلاتر الصنبور والدش", "Tap and shower filters", scene("tile-2")],
    ["under-sink", "أنظمة أسفل الحوض", "Under-sink systems", scene("tile-3")],
    ["cartridges", "شمعات الغيار", "Spare cartridges", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, sold90, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), sold90, isFeatured: category === "jugs-bottles" },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
