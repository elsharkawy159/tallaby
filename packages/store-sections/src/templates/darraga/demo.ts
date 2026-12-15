/**
 * Darraga's demo store and its own content (`darraga` with no niche pack):
 * Darraga Bikes, the tree look's city bike shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-21): parked city
 * bikes, helmets on a bar and on handlebars, lamps, a bell, a rear rack and a
 * bike shop floor. No riders, no hands, no brand logos; no new photo. Hero:
 * the two orange city bikes (7463837), as before; banner and about: the shop
 * floor (11075610).
 *
 * Gone with the tree look: the workshop price menu, "service in a day" and
 * the workshop and pick-up addresses with their hours (services, prices and
 * places only a seller can state).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * the products and what each is for, no safety claim. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  orangeBikes: pexels(7463837, 1600),
  orangeBikesSmall: pexels(7463837, 900),
  redBike: pexels(38119894, 900),
  shopFloor: pexels(11075610, 1600),
  helmetsBars: pexels(12956080, 900),
  helmetsWall: pexels(37625583, 900),
  headlight: pexels(30557807, 900),
  ledLamp: pexels(17774654, 900),
  rearRack: pexels(31032854, 900),
  bell: pexels(19335817, 900),
  pack: pexels(12220945, 900),
};

/** Darraga's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("دراجات وخوذ وإكسسوارات", "Bikes, helmets and accessories"),
    L("مقاس الإطار في صفحة كل دراجة", "Frame size on every bike's page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("دراجات مدينة وخوذ وإكسسوارات.", "City bikes, helmets and accessories.") },
  hero: {
    alt: L("دراجتا مدينة برتقاليتان على الرصيف", "Two orange city bikes on the pavement"),
    eyebrow: L("دراجات المدينة", "City bikes"),
    title: L("دراجات وخوذ وإكسسوارات", "Bikes, helmets and accessories"),
    line: L("خوذ وأضواء وحقائب ورفوف لدراجات المدينة.", "Helmets, lights, bags and racks for city bikes."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("ما الذي تبحث عنه؟", "What are you looking for?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("أساسيات الدراجة التي يختارها العملاء أكثر.", "The bike essentials customers pick most.") } },
  banner: {
    alt: L("دراجات معروضة داخل المتجر", "Bikes on display inside the shop"),
    eyebrow: L("الدراجات", "Bikes"),
    title: L("دراجات للتنقل في المدينة", "Bikes for getting around the city"),
    line: L("دراجات مدينة بإطار عادي ومنخفض، ومقاس كل إطار في صفحته.", "City bikes with standard and step-through frames, each with its frame size."),
    cta: L("تسوّق الدراجات", "Shop bikes"),
  },
  features: {
    title: L("قبل أول مشوار", "Before your first ride"),
    items: [
      { title: L("خوذة", "A helmet"), line: L("خوذ مدينة وطريق بمقاسات مختلفة.", "City and road helmets in several sizes.") },
      { title: L("أضواء", "Lights"), line: L("كشاف أمامي وضوء خلفي للمشاوير المسائية.", "A front lamp and a rear light for evening rides.") },
      { title: L("جرس", "A bell"), line: L("جرس للمقود بأشكال مختلفة.", "Handlebar bells in several styles.") },
      { title: L("رف أو حقيبة", "A rack or a bag"), line: L("رف خلفي أو حقيبة لحمل أغراضك.", "A rear rack or a bag to carry your things.") },
    ],
  },
  trust: [
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("مقاس الإطار والخوذة لكل منتج", "Frame and helmet sizes for every product") },
    { title: L("تشكيلة كاملة", "A full range"), line: L("دراجات وخوذ وأضواء وحقائب", "Bikes, helmets, lights and bags") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول دراجات وإكسسوارات جديدة.", "We write when new bikes and accessories arrive."),
  },
  about: {
    line: L("دراجات مدينة وخوذ وإكسسوارات.", "City bikes, helmets and accessories."),
    alt: L("دراجات معروضة داخل المتجر", "Bikes on display inside the shop"),
    title: L("دراجات للتنقل في المدينة", "Bikes for getting around the city"),
    text: L(
      "نختار دراجات وخوذًا وأضواء وحقائب للتنقل اليومي، ونعرض مواصفات كل منتج بوضوح.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We pick bikes, helmets, lights and bags for daily rides, with clear specs for every product.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو منتج.", "Ask about a size or a product."),
  },
  faq: {
    line: L("المقاسات والطلبات والاستبدال.", "Sizes, orders and exchanges."),
    items: [
      { question: L("كيف أختار مقاس الدراجة؟", "How do I choose a bike size?"), answer: L("مقاس الإطار في صفحة كل دراجة. لأي سؤال، تواصل معنا.", "Each bike's page lists its frame size. For any question, contact us.") },
      { question: L("كيف أختار مقاس الخوذة؟", "How do I choose a helmet size?"), answer: L("محيط الرأس المناسب مكتوب في صفحة كل خوذة.", "Each helmet's page lists the head size it fits.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.orangeBikes, tall: PHOTOS.orangeBikesSmall },
    banner: PHOTOS.shopFloor,
    story: PHOTOS.shopFloor,
  },
};

export const DEMO = demoStore({
  name: L("عجلة بايكس", "Darraga Bikes"),
  description: L("دراجات مدينة وخوذ وإكسسوارات.", "City bikes, helmets and accessories."),
  categories: [
    ["bikes", "دراجات", "Bikes", PHOTOS.redBike],
    ["helmets", "خوذ", "Helmets", PHOTOS.helmetsBars],
    ["gear", "أضواء وأدوات", "Lights & gear", PHOTOS.headlight],
    ["racks", "رفوف وحوامل", "Racks & carriers", PHOTOS.rearRack],
    ["bells", "أجراس", "Bells", PHOTOS.bell],
    ["bags", "حقائب", "Bags", PHOTOS.pack],
  ],
  products: [
    ["city-helmet", "helmets", "خوذة مدينة", "City Helmet", PHOTOS.helmetsBars, 1450, { isFeatured: true, rating: 4.8, sold90: 96 }],
    ["light-road-helmet", "helmets", "خوذة طريق خفيفة", "Light Road Helmet", PHOTOS.helmetsWall, 1850, { compareAtPrice: 2100, sold90: 40 }],
    ["front-headlight", "gear", "كشاف أمامي", "Front Headlight", PHOTOS.headlight, 380, { sold90: 120 }],
    ["classic-led-lamp", "gear", "كشاف LED كلاسيكي", "Classic LED Lamp", PHOTOS.ledLamp, 450, { sold90: 64 }],
    ["rear-rack-reflector", "racks", "رف خلفي بعاكس", "Rear Rack with Reflector", PHOTOS.rearRack, 690, { sold90: 38 }],
    ["brass-bell", "bells", "جرس نحاس", "Brass Bell", PHOTOS.bell, 150, { sold90: 150 }],
    ["commuter-pack", "bags", "حقيبة تنقل ٢٠ لتر", "Commuter Pack 20 L", PHOTOS.pack, 1650, { sold90: 44 }],
    ["orange-city-bike", "bikes", "دراجة مدينة برتقالية", "Orange City Bike", PHOTOS.orangeBikesSmall, 14500, { isFeatured: true, rating: 4.9, sold90: 22 }],
    ["red-step-through", "bikes", "دراجة حمراء بإطار منخفض", "Red Step-Through Bike", PHOTOS.redBike, 12900, { compareAtPrice: 13900, sold90: 18 }],
    // Two more for lights and gear, so its carousel fills a row of four.
    ["handlebar-bell", "gear", "جرس للمقود", "Handlebar Bell", PHOTOS.bell, 190, { sold90: 16 }],
    ["rear-carrier", "gear", "حامل أمتعة خلفي", "Rear Carrier", PHOTOS.rearRack, 750, { sold90: 14 }],
  ],
});
