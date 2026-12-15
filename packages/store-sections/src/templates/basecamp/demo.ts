/**
 * Basecamp's demo store and its own content (`basecamp` with no niche pack):
 * Wadi Outdoor, the tree look's camping shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20): tents on sand
 * and in a canyon, a desert camp, backpacks and a gear flat lay. No people
 * and no brand marks; no new photo. Hero: the desert camp at night
 * (10434667), as before; banner and about: the tents in a canyon (30069036).
 *
 * Gone with the tree look: the made-up gear brands (a template names no
 * brand the seller may not carry).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  desertCamp: pexels(10434667, 1920),
  desertCampTall: pexels(10434667, 1000),
  desertCampSmall: pexels(10434667, 900),
  whiteSandTent: pexels(18353868, 900),
  canyonTents: pexels(30069036, 1600),
  canyonTentsSmall: pexels(30069036, 900),
  packOnRock: pexels(30829443, 900),
  daypack: pexels(1178525, 900),
  flatLay: pexels(821750, 900),
  bottle: pexels(8032842, 900),
  powerBank: pexels(3921704, 900),
  watch: pexels(13007642, 900),
};

/** Basecamp's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خيام وحقائب وأدوات للرحلات", "Tents, packs and trip gear"),
    L("الوزن والمقاس في صفحة كل منتج", "Weight and size on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("معدات تخييم ورحلات للصحراء والجبل.", "Camping and trip gear for desert and mountain.") },
  hero: {
    alt: L("مخيم في الصحراء ليلًا", "A desert camp at night"),
    eyebrow: L("موسم التخييم", "Camping season"),
    title: L("معدات التخييم والرحلات", "Camping and trip gear"),
    line: L("خيام وحقائب وكشافات وزمزميات للرحلات.", "Tents, packs, lamps and bottles for trips."),
    cta: L("جهّز رحلتك", "Gear up for the trip"),
  },
  categories: { title: L("حسب نوع الرحلة", "Shop by trip") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("المعدات التي يختارها العملاء أكثر.", "The gear customers pick most.") } },
  banner: {
    alt: L("خيام في وادٍ صخري", "Tents in a rocky canyon"),
    eyebrow: L("خيام ومخيم", "Tents and camp"),
    title: L("خيمة لكل رحلة", "A tent for every trip"),
    line: L("خيام لفردين ولعائلة، وعدد الأفراد والوزن في صفحة كل خيمة.", "Tents for two and for families, with capacity and weight on each tent's page."),
    cta: L("تسوّق الخيام", "Shop tents"),
  },
  features: {
    title: L("في صفحة كل منتج", "On every product page"),
    items: [
      { title: L("الوزن", "Weight"), line: L("وزن كل خيمة وحقيبة وأداة.", "The weight of every tent, pack and tool.") },
      { title: L("المقاس والسعة", "Size and capacity"), line: L("عدد الأفراد ولترات الحقيبة.", "How many people, and how many litres.") },
      { title: L("الخامة", "Material"), line: L("قماش الخيمة والحقيبة والزمزمية.", "The fabric of tents, packs and bottles.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن منتج.", "Contact us with any question about a product.") },
    ],
  },
  trust: [
    { title: L("مواصفات واضحة", "Clear specs"), line: L("الوزن والمقاس والخامة لكل منتج", "Weight, size and material for every product") },
    { title: L("تشكيلة كاملة", "A full range"), line: L("خيام وحقائب وأدوات وأجهزة شحن", "Tents, packs, tools and power") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("جديد معدات التخييم", "New camping gear"),
    line: L("اشترك ليصلك جديد المعدات.", "Subscribe for new gear."),
  },
  about: {
    line: L("معدات تخييم ورحلات للصحراء والجبل.", "Camping and trip gear for desert and mountain."),
    alt: L("خيام في وادٍ صخري", "Tents in a rocky canyon"),
    title: L("معدات للرحلات البرية", "Gear for the outdoors"),
    text: L(
      "نختار خيامًا وحقائب وأدوات للرحلات، ونعرض مواصفات كل منتج بوضوح.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We pick tents, packs and tools for trips, with clear specs for every product.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("أرسل سؤالك عن المعدات.", "Send your question about gear."),
  },
  faq: {
    line: L("المعدات والمقاسات والطلبات.", "Gear, sizes and orders."),
    items: [
      { question: L("كيف أختار الخيمة المناسبة؟", "How do I choose the right tent?"), answer: L("راجع عدد الأفراد والوزن والمقاس في صفحة كل خيمة.", "Check the capacity, weight and size on each tent's page.") },
      { question: L("كيف أختار حجم الحقيبة؟", "How do I choose a pack size?"), answer: L("سعة كل حقيبة باللتر في صفحتها.", "Each pack's page gives its size in litres.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.desertCamp, tall: PHOTOS.desertCampTall },
    banner: PHOTOS.canyonTents,
    story: PHOTOS.canyonTents,
  },
};

export const DEMO = demoStore({
  name: L("وادي أوتدور", "Wadi Outdoor"),
  description: L("معدات تخييم ورحلات للصحراء والجبل.", "Camping and trip gear for the desert and the mountains."),
  categories: [
    ["tents", "خيم ومخيم", "Tents & camp", PHOTOS.whiteSandTent],
    ["packs", "حقائب", "Packs", PHOTOS.packOnRock],
    ["trail", "أدوات الرحلة", "Trail kit", PHOTOS.flatLay],
    ["water", "المياه والزمزميات", "Water & bottles", PHOTOS.bottle],
    ["power", "أجهزة وشحن", "Devices & power", PHOTOS.powerBank],
  ],
  products: [
    ["dome-tent-3p", "tents", "خيمة قبة ٣ أفراد", "Dome Tent, 3 Person", PHOTOS.whiteSandTent, 4200, { isFeatured: true, rating: 4.8, sold90: 74 }],
    ["canyon-tent-2p", "tents", "خيمة خفيفة لفردين", "Light Tent, 2 Person", PHOTOS.canyonTentsSmall, 3100, { sold90: 58 }],
    ["desert-camp-kit", "tents", "طقم مخيم الصحراء", "Desert Camp Kit", PHOTOS.desertCampSmall, 8900, { compareAtPrice: 9900, isFeatured: true, sold90: 21 }],
    // A fourth camp product, so the category carousel (the 1st category) shows a full row.
    ["camp-starter-kit", "tents", "طقم بداية التخييم", "Camp Starter Kit", PHOTOS.flatLay, 1650, { sold90: 34 }],
    ["trek-pack-45l", "packs", "حقيبة ظهر ٤٥ لتر", "Trek Pack 45 L", PHOTOS.packOnRock, 2650, { rating: 4.7, sold90: 66 }],
    ["canvas-daypack", "packs", "حقيبة يومية من قماش الكانفاس", "Canvas Daypack", PHOTOS.daypack, 1350, { sold90: 90 }],
    ["trail-essentials-set", "trail", "طقم أساسيات الرحلة", "Trail Essentials Set", PHOTOS.flatLay, 1150, { sold90: 102 }],
    ["insulated-bottle", "water", "زمزمية معزولة", "Insulated Bottle", PHOTOS.bottle, 420, { sold90: 160 }],
    ["solar-power-bank", "power", "بطارية شحن متنقلة للرحلات", "Trip Power Bank", PHOTOS.powerBank, 890, { compareAtPrice: 990, sold90: 70 }],
    ["gps-trail-watch", "power", "ساعة GPS للرحلات", "GPS Trail Watch", PHOTOS.watch, 3650, { inStock: false, rating: 4.6, sold90: 28 }],
  ],
});
