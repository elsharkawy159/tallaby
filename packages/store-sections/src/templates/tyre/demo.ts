/**
 * Kawetch's demo store and its own content (`tyre`, no niche pack: the tyres
 * and batteries niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v6), with no ratings and no previous
 * prices (a template shows no invented figures and no offers), and the most
 * ordered product first, so the newest product is also one the home's
 * best-sellers grid shows. Every tyre keeps its size in its name, since sizes
 * are searched as text. The tree's fitting at your address in 45 minutes, its
 * fitting times, its instalments with no interest and its centre's address
 * are gone: they were services and facts no store can keep as written.
 * `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-21):
 * tyre stacks and treads, a portable inflator, a pressure gauge, rubber floor
 * mats, an action camera and a power bank. No people, no hands, no wheel
 * badges or tyre brands. Hero and about page 11790285 (stacked tyres). No new
 * photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no fitment, safety or delivery promises. The Arabic for tyres
 * («إطارات») is the theme's name without its kasra («إِطارات»), so the Liquid
 * checks still find no theme name in the copy. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  allTerrain: pexels(36353556, 900),
  tread: pexels(34357288, 900),
  stacks: pexels(11790285, 900),
  stacksWide: pexels(11790285, 1920),
  rows: pexels(15392185, 900),
  inflator: pexels(12996982, 900),
  gauge: pexels(39649976, 900),
  floorMat: pexels(28055130, 900),
  camera: pexels(2294894, 900),
  powerBank: pexels(3921704, 900),
};

/** Kawetch's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("المقاس والمواصفات في صفحة كل إطار", "Size and specs on every tyre’s page"),
    L("إطارات ومنفاخ وعُدد", "Tyres, pumps and tools"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  labels: { search: L("ابحث بالمقاس، مثلًا 205/55 R16", "Search a size, e.g. 205/55 R16") },
  hero: {
    alt: L("رصّات إطارات في مخزن", "Stacks of tyres in a store room"),
    eyebrow: L("ابحث بالمقاس", "Search by size"),
    title: L("ما مقاس إطاراتك؟", "What size are your tyres?"),
    line: L("اكتب المقاس كما هو على جانب الإطار.", "Type the size as it is printed on the sidewall."),
    cta: L("كل المنتجات", "All products"),
  },
  categories: { title: L("الإطارات وأدواتها", "Tyres and kit") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  features: {
    eyebrow: L("قبل أن تطلب", "Before you order"),
    title: L("اعرف مقاس إطارك", "Find your tyre size"),
    line: L("أربع خطوات سهلة.", "Four easy steps."),
    items: [
      { title: L("انظر إلى جانب الإطار", "Look at the sidewall"), line: L("المقاس مكتوب عليه، مثل 205/55 R16.", "The size is printed on it, like 205/55 R16."), alt: L("جانب الإطار", "The sidewall") },
      { title: L("اكتب المقاس", "Type the size"), line: L("في البحث أعلى الصفحة.", "In the search at the top of the page."), alt: L("البحث", "Search") },
      { title: L("قارن المواصفات", "Compare the specs"), line: L("في صفحة كل إطار.", "On every tyre’s page."), alt: L("المواصفات", "Specs") },
      { title: L("اسألنا", "Ask us"), line: L("أرسل صورة جانب الإطار إن لم تكن متأكدًا.", "Send a photo of the sidewall if you are not sure."), alt: L("سؤال", "A question") },
    ],
  },
  custom: {
    "help-eyebrow": L("مساعدة", "Help"),
    "help-title": L("لا تعرف المقاس؟", "Not sure of your size?"),
    "help-line": L("أرسل لنا صورة لجانب الإطار، وسنرد عليك.", "Send us a photo of the tyre’s sidewall, and we will reply."),
    "help-cta": L("تواصل معنا", "Contact us"),
  },
  newsletter: {
    title: L("الجديد في بريدك", "New arrivals in your inbox"),
    line: L("رسالة عن أحدث الإطارات والأدوات في المتجر.", "A letter about the newest tyres and tools in the shop."),
  },
  footer: { line: L("إطارات وأدوات ضغط وإكسسوارات للسيارات.", "Tyres, pressure tools and car accessories.") },
  about: {
    line: L("إطارات وأدوات ضغط وإكسسوارات للسيارات.", "Tyres, pressure tools and car accessories."),
    alt: L("رصّات إطارات في مخزن", "Stacks of tyres in a store room"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("الإطار المناسب لسيارتك", "The right tyre for your car"),
    text: L(
      "نختار إطارات بمقاسات مختلفة وأدوات للعناية بها، ونكتب المقاس والمواصفات في صفحة كل منتج.\nتواصل معنا لأي سؤال عن المقاس.",
      "We choose tyres in many sizes and the tools to care for them, and list the size and specs on every product page.\nContact us with any question about a size.",
    ),
    more: L("تواصل معنا لأي سؤال عن المقاس.", "Contact us with any question about a size."),
    cta: L("تسوّق الإطارات", "Shop tyres"),
  },
  contact: {
    title: L("أرسل مقاسك أو صورة الإطار", "Send your size or a photo of your tyre"),
    line: L("تواصل معنا لأي سؤال عن مقاس أو منتج أو طلب.", "Contact us with any question about a size, a product or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المقاسات والطلبات والدفع.", "Sizes, orders and payment."),
    question: L("أين أجد مقاس الإطار؟", "Where do I find my tyre size?"),
    answer: L("مكتوب على جانب الإطار، مثل 205/55 R16. تواصل معنا إن لم تكن متأكدًا.", "It is printed on the sidewall, like 205/55 R16. Contact us if you are not sure."),
    items: [
      { question: L("أين أجد مقاس الإطار؟", "Where do I find my tyre size?"), answer: L("مكتوب على جانب الإطار، مثل 205/55 R16. تواصل معنا إن لم تكن متأكدًا.", "It is printed on the sidewall, like 205/55 R16. Contact us if you are not sure.") },
      { question: L("كيف أبحث بالمقاس؟", "How do I search by size?"), answer: L("اكتب المقاس في البحث، وتظهر الإطارات التي في اسمها.", "Type the size in the search, and the tyres with it in their name show up.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("ما طرق الدفع؟", "How can I pay?"), answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "The payment methods are shown at checkout.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.stacksWide, tall: PHOTOS.stacksWide },
    story: PHOTOS.stacksWide,
  },
};

const catalogue = demoStore({
  name: L("مركز كاوتش", "Kawetch Center"),
  description: L("إطارات وأدوات ضغط وإكسسوارات للسيارات.", "Tyres, pressure tools and car accessories."),
  categories: [
    ["tyres", "إطارات", "Tyres", PHOTOS.allTerrain],
    ["tools", "منفاخ وعُدد", "Pumps & tools", PHOTOS.inflator],
    ["extras", "إضافات", "Add-ons", PHOTOS.floorMat],
    ["sets", "أطقم إطارات", "Tyre sets", PHOTOS.stacks],
    ["electronics", "إلكترونيات", "Electronics", PHOTOS.camera],
  ],
  products: [
    // The most ordered product first: the newest is also a best seller (see the header).
    ["touring-205-55-r16", "tyres", "إطار ملاكي 205/55 R16", "Touring Tyre 205/55 R16", PHOTOS.tread, 3600, { sold90: 210 }],
    ["all-terrain-265-70-r16", "tyres", "إطار للطرق الوعرة 265/70 R16", "All-Terrain Tyre 265/70 R16", PHOTOS.allTerrain, 5400, { isFeatured: true, sold90: 96 }],
    ["set-of-four-195-65-r15", "sets", "طقم ٤ إطارات 195/65 R15", "Set of Four 195/65 R15", PHOTOS.stacks, 12800, { isFeatured: true, sold90: 74 }],
    ["sport-225-45-r17", "tyres", "إطار رياضي 225/45 R17", "Sport Tyre 225/45 R17", PHOTOS.rows, 4700, { sold90: 52 }],
    ["portable-inflator", "tools", "منفاخ إطارات محمول", "Portable Tyre Inflator", PHOTOS.inflator, 1150, { sold90: 160 }],
    ["pressure-gauge", "tools", "مقياس ضغط الهواء", "Tyre Pressure Gauge", PHOTOS.gauge, 320, { sold90: 140 }],
    ["rubber-floor-mats", "extras", "دواسات مطاطية", "Rubber Floor Mats", PHOTOS.floorMat, 950, { sold90: 120 }],
    ["dash-camera", "electronics", "كاميرا لوحة القيادة", "Dash Camera", PHOTOS.camera, 2400, { sold90: 41 }],
    ["jump-power-bank", "electronics", "شاحن متنقل للسيارة", "Car Power Bank", PHOTOS.powerBank, 790, { inStock: false, sold90: 36 }],
    // The fourth tyre, so the tyres row fills four.
    ["highway-215-60-r16", "tyres", "إطار طرق سريعة 215/60 R16", "Highway Tyre 215/60 R16", PHOTOS.stacks, 3900, { sold90: 18 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
