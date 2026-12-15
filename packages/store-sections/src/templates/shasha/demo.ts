/**
 * Shasha's demo store and its own content (`shasha` with no niche pack; the
 * small appliances niche has none yet): Shasha, the tree look's catalogue
 * unchanged (Pexels, each checked by eye 2026-10-23: over-ear headphones, a
 * smartwatch on charts, a living-room TV, earbuds in their cases, a router, a
 * smart speaker and power banks on marble; no people, hands or logos).
 *
 * The hero's campaign photo and its two side campaigns are the tree look's
 * three carousel banners (5269735, 7947641, 6980724); story and about:
 * 3921718 (chargers and cables on marble), as the tree look's about page.
 * The tree look's warranty plans, "open before you pay" and protection
 * promises are gone: a template promises no service a seller may not offer.
 *
 * The theme's Arabic name is the word for one screen («شاشة»), and no section
 * setting may hold a theme's name (`testLiquidTemplate`), so the bound copy
 * says «شاشات» or «تلفزيون» instead.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's would. Copy
 * follows the template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  headphonesBanner: pexels(5269735),
  watchBanner: pexels(7947641),
  tvBanner: pexels(6980724),
  pulseBuds: pexels(8858287, 900),
  airBuds: pexels(11390378, 900),
  watch: pexels(7947641, 900),
  headphones: pexels(5269735, 900),
  tvRoom: pexels(6980724, 900),
  router: pexels(28348054, 900),
  speaker: pexels(1279107, 900),
  powerBank: pexels(3921704, 900),
  chargers: pexels(3921718),
};

/** Shasha's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("سماعات وساعات ذكية وشواحن", "Earbuds, smartwatches and chargers"),
    L("مواصفات كل جهاز في صفحته", "Every device's specs on its page"),
    L("تابع طلبك من صفحة طلباتي", "Follow your order on My orders"),
  ],
  footer: { line: L("سماعات وساعات ذكية وأجهزة للبيت وشواحن.", "Earbuds, smartwatches, home devices and chargers.") },
  hero: {
    alt: L("سماعة رأس على طاولة خشبية", "Over-ear headphones on a wooden table"),
    eyebrow: L("وصل جديد", "New in"),
    title: L("سماعات ومكبرات صوت", "Earbuds and speakers"),
    line: L("سماعات لاسلكية ومكبرات صوت، ومواصفات كل جهاز في صفحته.", "Wireless earbuds and speakers, with every device's specs on its page."),
    cta: L("تسوّق السماعات", "Shop audio"),
  },
  slides: [
    {
      alt: L("ساعة ذكية على ورق رسوم بيانية", "A smartwatch on printed charts"),
      eyebrow: L("ساعات ذكية", "Smartwatches"),
      title: L("ساعات ذكية", "Smartwatches"),
      line: L("ساعات ذكية للاستخدام اليومي.", "Smartwatches for every day."),
      cta: L("تسوّق الساعات", "Shop watches"),
    },
    {
      alt: L("تلفزيون على جدار غرفة معيشة بها كنبة رمادية", "A TV on a living-room wall with a grey sofa"),
      eyebrow: L("التلفزيون والبيت", "TV & home"),
      title: L("التلفزيون والبيت", "TV & home"),
      line: L("شاشات وأجهزة بث.", "TVs and streaming boxes."),
      cta: L("تسوّق التلفزيون والبيت", "Shop TV & home"),
    },
  ],
  categories: { title: L("اختر جهازك", "Pick your device") },
  products: { primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("الأجهزة الأكثر طلبًا في المتجر.", "The devices people order most.") } },
  features: {
    eyebrow: L("الأقسام", "What we sell"),
    title: L("لكل جهاز استخدامه", "A device for every use"),
    items: [
      { title: L("سماعات", "Audio"), line: L("سماعات أذن ورأس ومكبرات صوت.", "Earbuds, headphones and speakers."), alt: L("سماعتا أذن في علبتهما", "Earbuds in their case") },
      { title: L("ساعات ذكية", "Smartwatches"), line: L("للرياضة والعمل وكل يوم.", "For sport, work and every day."), alt: L("ساعة ذكية على ورق رسوم بيانية", "A smartwatch on printed charts") },
      { title: L("التلفزيون والبيت", "TV & home"), line: L("أجهزة بث وراوترات للبيت.", "Streaming boxes and routers for the home."), alt: L("راوتر واي فاي", "A Wi-Fi router") },
      { title: L("الطاقة", "Power"), line: L("شواحن متنقلة وشواحن وكابلات.", "Power banks, chargers and cables."), alt: L("شاحن متنقل على رخام", "A power bank on marble") },
    ],
  },
  story: {
    alt: L("شاحن متنقل وشاحن وكابلات على رخام", "A power bank, a charger and cables on marble"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("الجهاز المناسب لاستخدامك", "The right device for your use"),
    text: L("نختار سماعات وساعات وأجهزة للبيت وشواحن، ونعرض مواصفات كل جهاز بوضوح.", "We choose earbuds, watches, home devices and chargers, and show every device's specs clearly."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  newsletter: {
    title: L("اعرف الأجهزة الجديدة أولًا", "Hear about new devices first"),
    line: L("أجهزة جديدة وأخبار المتجر في بريدك.", "New devices and store news in your inbox."),
  },
  about: {
    line: L("سماعات وساعات ذكية وأجهزة للبيت وشواحن.", "Earbuds, smartwatches, home devices and chargers."),
    alt: L("شاحن متنقل وشاحن وكابلات على رخام", "A power bank, a charger and cables on marble"),
    title: L("الجهاز المناسب لاستخدامك", "The right device for your use"),
    text: L(
      "نختار سماعات وساعات وأجهزة للبيت وشواحن، ونعرض مواصفات كل جهاز بوضوح.\nولأي سؤال عن جهاز أو مواصفاته، تواصل معنا.",
      "We choose earbuds, watches, home devices and chargers, and show every device's specs clearly.\nFor any question about a device or its specs, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن جهاز أو مواصفاته.", "Ask about a device or its specs."),
  },
  faq: {
    line: L("الأجهزة والمواصفات والطلبات.", "Devices, specs and orders."),
    items: [
      { question: L("كيف أعرف مواصفات الجهاز؟", "How do I check a device's specs?"), answer: L("تظهر مواصفات كل جهاز وتوافقه في صفحة المنتج.", "Each device's specs and compatibility are shown on its product page.") },
      { question: L("هل يوجد ضمان على الأجهزة؟", "Do the devices come with a warranty?"), answer: L("إن كان للجهاز ضمان فمدته مذكورة في صفحة المنتج.", "If a device has a warranty, its term is on the product page.") },
      { question: L("أين أتابع طلبي؟", "Where do I follow my order?"), answer: L("تجد حالة طلبك في صفحة طلباتي.", "Your order's status is on My orders.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.headphonesBanner, tall: PHOTOS.headphonesBanner },
    slides: [PHOTOS.watchBanner, PHOTOS.tvBanner],
    features: [PHOTOS.pulseBuds, PHOTOS.watch, PHOTOS.router, PHOTOS.powerBank],
    story: PHOTOS.chargers,
  },
};

export const DEMO = demoStore({
  name: L("شاشة", "Shasha"),
  description: L("سماعات وساعات ذكية وشاشات وشواحن.", "Earbuds, smartwatches, TVs and chargers."),
  categories: [
    ["audio", "سماعات", "Audio", PHOTOS.pulseBuds],
    ["watches", "ساعات", "Watches", PHOTOS.watch],
    ["tv", "التلفزيون والبيت", "TV & home", PHOTOS.tvRoom],
    ["power", "الطاقة", "Power", PHOTOS.powerBank],
    ["headphones", "سماعات رأس", "Headphones", PHOTOS.headphones],
    ["speakers", "مكبرات صوت", "Speakers", PHOTOS.speaker],
    ["networking", "راوترات", "Routers", PHOTOS.router],
    ["chargers", "شواحن وكابلات", "Chargers & cables", PHOTOS.chargers],
  ],
  products: [
    ["pulse-buds-pro", "audio", "سماعة Pulse Buds Pro", "Pulse Buds Pro", PHOTOS.pulseBuds, 1090, { compareAtPrice: 1730, isFeatured: true, rating: 4.6, sold90: 140 }],
    ["sport-smartwatch", "watches", "ساعة ذكية سبورت", "Sport Smartwatch", PHOTOS.watch, 890, { compareAtPrice: 1450, sold90: 88 }],
    ["tv-box-4k", "tv", "جهاز بث 4K", "4K TV Box", PHOTOS.tvRoom, 690, { compareAtPrice: 1250, sold90: 41 }],
    ["magnetic-power-bank-10k", "power", "شاحن متنقل مغناطيسي 10K", "Magnetic Power Bank 10K", PHOTOS.powerBank, 1090, { compareAtPrice: 1835, sold90: 22 }],
    ["studio-headphones", "headphones", "سماعة رأس استوديو", "Studio Headphones", PHOTOS.headphones, 590, { compareAtPrice: 990, sold90: 30 }],
    ["air-buds-4", "audio", "سماعة Air Buds 4", "Air Buds 4", PHOTOS.airBuds, 790, { rating: 4.7, sold90: 64 }],
    ["wifi-router", "networking", "راوتر Wi-Fi", "Wi-Fi Router", PHOTOS.router, 1290, { sold90: 36 }],
    ["mini-smart-speaker", "speakers", "مكبر صوت ذكي صغير", "Mini Smart Speaker", PHOTOS.speaker, 990, { inStock: false, sold90: 18 }],
    ["charger-and-cable-kit", "chargers", "شاحن سريع وكابلات", "Fast Charger & Cable Kit", PHOTOS.chargers, 450, { compareAtPrice: 690, sold90: 120 }],
    // Two more for audio, so its carousel fills a row of four (v5).
    ["wireless-over-ear", "audio", "سماعة رأس لاسلكية", "Wireless Over-Ear Headphones", PHOTOS.headphones, 1290, { sold90: 16 }],
    ["home-speaker", "audio", "مكبر صوت منزلي", "Home Speaker", PHOTOS.speaker, 1190, { sold90: 14 }],
  ],
});
