/**
 * TechHub's demo store and its own content (`techhub` with no niche pack):
 * Volta Store, the tree look's catalogue unchanged (Pexels, each checked by
 * eye 2026-10-20: devices on plain backgrounds, no people and no visible
 * brand logos). Its brands (Nova, Arc, Kite, Lumen) are the demo products'
 * own names, so the brand tiles name only what the catalogue sells.
 *
 * The hero has no photo (the search is the hero, as on the tree look). Story
 * and about: the showroom 11297769, as before. The tree look's about page
 * figures (orders delivered, governorates, a rating, delivery hours) are
 * gone: a template states no store's figures.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: what each product page lists, no warranty,
 * delivery or spec claims. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  headphones: pexels(7772548, 900),
  buds: pexels(3921817, 900),
  budsBlack: pexels(8858287, 900),
  budsOpen: pexels(3921830, 900),
  phone: pexels(11934173, 900),
  phonePair: pexels(215581, 900),
  phoneSlim: pexels(1334603, 900),
  laptop: pexels(4884116, 900),
  laptopDesk: pexels(5942722, 900),
  watch: pexels(13007642, 900),
  watchWhite: pexels(31406900, 900),
  keyboard: pexels(9020272, 900),
  keyboardColour: pexels(34877295, 900),
  speaker: pexels(20323501, 900),
  homeCam: pexels(33104382, 900),
  tablet: pexels(10535365, 900),
  store: pexels(11297769),
};

const brand = (name: string) => L(name, name);

/** Volta Store's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("صور ومواصفات لكل منتج", "Photos and specs for every product"),
    L("هواتف وحواسيب وسماعات", "Phones, laptops and audio"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  labels: { search: L("ابحث عن هاتف، حاسوب محمول، سماعة…", "Search phones, laptops, headphones…") },
  footer: { line: L("هواتف وحواسيب وسماعات وأجهزة ذكية بمواصفات واضحة.", "Phones, laptops, audio and smart devices with clear specs.") },
  hero: {
    title: L("عمّ تبحث اليوم؟", "What are you shopping for today?"),
    line: L("ابحث باسم المنتج أو العلامة التجارية أو الموديل.", "Search by product, brand or model number."),
    cta: L("تسوّق الأجهزة", "Shop devices"),
  },
  categories: { title: L("الأقسام", "Departments") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الأجهزة الأكثر طلبًا في المتجر.", "The devices people order most.") } },
  story: {
    alt: L("صالة عرض أجهزة إلكترونية", "An electronics showroom"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("الجهاز المناسب لاستخدامك", "The right device for your use"),
    text: L("نختار هواتف وحواسيب وسماعات وملحقات، ونعرض مواصفات كل جهاز بوضوح.", "We choose phones, laptops, audio and accessories, and show every device's specs clearly."),
    cta: L("من نحن", "About us"),
  },
  features: {
    title: L("ما تجده في صفحة كل جهاز", "What every device page lists"),
    items: [
      { title: L("المعالج والذاكرة", "Processor and memory"), line: L("مكتوبة في صفحة كل جهاز.", "Listed on every device page.") },
      { title: L("الشاشة والبطارية", "Screen and battery"), line: L("المقاس والسعة كما يذكرها المصنّع.", "Size and capacity as the maker states them.") },
      { title: L("الألوان والسعات", "Colours and storage"), line: L("اختر ما يناسبك من صفحة المنتج.", "Pick yours on the product page.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا قبل الطلب أو بعده.", "Contact us before or after you order.") },
    ],
  },
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول جهاز جديد.", "We write when a new device arrives."),
  },
  about: {
    line: L("هواتف وحواسيب وسماعات وأجهزة ذكية بمواصفات واضحة.", "Phones, laptops, audio and smart devices with clear specs."),
    alt: L("صالة عرض أجهزة إلكترونية", "An electronics showroom"),
    title: L("الجهاز المناسب لاستخدامك", "The right device for your use"),
    text: L(
      "نختار هواتف وحواسيب وسماعات وملحقات، ونعرض مواصفات كل جهاز بوضوح.\nولأي سؤال عن جهاز قبل الشراء، تواصل معنا.",
      "We choose phones, laptops, audio and accessories, and show every device's specs clearly.\nFor any question about a device before you buy, contact us.",
    ),
  },
  contact: {
    title: L("الدعم", "Support"),
    line: L("نساعدك في اختيار الجهاز المناسب.", "We help you pick the right device."),
  },
  faq: {
    line: L("الأجهزة والمواصفات والطلبات.", "Devices, specs and orders."),
    items: [
      {
        question: L("كيف أختار الجهاز المناسب؟", "How do I pick the right device?"),
        answer: L("قارن المواصفات في صفحة كل منتج، وتواصل معنا لأي سؤال.", "Compare the specs on each product page, and contact us with any question."),
      },
      { question: L("أين أجد ألوان الجهاز وسعاته؟", "Where do I find a device's colours and storage?"), answer: L("الألوان والسعات المتاحة في صفحة كل منتج.", "Each product's page lists its colours and storage options.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    // The brands the demo products carry, as wordmarks (not in the kit; a pack may name its own or none).
    "brands-title": L("علامات نبيعها", "Brands we carry"),
    "brand-1": brand("NOVA"),
    "brand-2": brand("ARC"),
    "brand-3": brand("KITE"),
    "brand-4": brand("LUMEN"),
  },
  photos: { story: PHOTOS.store },
};

export const DEMO = demoStore({
  name: L("فولتا ستور", "Volta Store"),
  description: L("هواتف وحواسيب وسماعات وأجهزة ذكية.", "Phones, laptops, audio and smart devices."),
  categories: [
    ["audio", "سماعات وصوت", "Audio", PHOTOS.headphones],
    ["phones", "هواتف", "Phones", PHOTOS.phonePair],
    ["laptops", "حواسيب محمولة وأجهزة لوحية", "Laptops & tablets", PHOTOS.laptop],
    ["wearables", "ساعات ذكية", "Wearables", PHOTOS.watch],
    ["accessories", "لوحات مفاتيح وإكسسوارات", "Keyboards & accessories", PHOTOS.keyboard],
    ["smart-home", "المنزل الذكي", "Smart home", PHOTOS.speaker],
    ["earbuds", "سماعات لاسلكية", "Earbuds", PHOTOS.buds],
    ["tablets", "أجهزة لوحية", "Tablets", PHOTOS.tablet],
  ],
  products: [
    ["nova-anc-700", "audio", "سماعة Nova ANC 700 لاسلكية", "Nova ANC 700 Wireless Headphones", PHOTOS.headphones, 4299, { compareAtPrice: 4999, isFeatured: true, rating: 4.8, sold90: 312 }],
    ["nova-pulse-buds-pro", "earbuds", "سماعة Nova Pulse Buds Pro", "Nova Pulse Buds Pro", PHOTOS.budsBlack, 2450, { compareAtPrice: 2899, isFeatured: true, rating: 4.6, sold90: 241 }],
    ["nova-air-buds", "earbuds", "سماعة Nova Air Buds", "Nova Air Buds", PHOTOS.budsOpen, 1990, { sold90: 57 }],
    ["arc-x14-5g", "phones", "هاتف Arc X14 5G", "Arc X14 5G Smartphone", PHOTOS.phone, 18999, { isFeatured: true, rating: 4.7, sold90: 96 }],
    ["arc-x14-duo", "phones", "هاتف Arc X14 Duo", "Arc X14 Duo", PHOTOS.phonePair, 15499, { sold90: 52 }],
    ["arc-x14-lite", "phones", "هاتف Arc X14 Lite", "Arc X14 Lite", PHOTOS.phoneSlim, 12499, { compareAtPrice: 13999, sold90: 174 }],
    ["kite-air-14", "laptops", "حاسوب محمول Kite Air 14", "Kite Air 14 Laptop", PHOTOS.laptop, 38500, { isFeatured: true, rating: 4.8, sold90: 63 }],
    ["kite-pro-16", "laptops", "حاسوب محمول Kite Pro 16", "Kite Pro 16 Laptop", PHOTOS.laptopDesk, 54900, { isFeatured: true, sold90: 21 }],
    ["kite-tab-11", "tablets", "جهاز لوحي Kite Tab 11", "Kite Tab 11", PHOTOS.tablet, 11200, { sold90: 34 }],
    ["lumen-watch-5", "wearables", "ساعة Lumen Watch 5", "Lumen Watch 5", PHOTOS.watch, 6750, { isFeatured: true, rating: 4.6, sold90: 148 }],
    ["lumen-watch-lite", "wearables", "ساعة Lumen Lite", "Lumen Watch Lite", PHOTOS.watchWhite, 2299, { compareAtPrice: 2799, sold90: 88 }],
    ["kite-mech-keyboard", "accessories", "لوحة مفاتيح Kite ميكانيكية", "Kite Mechanical Keyboard", PHOTOS.keyboardColour, 2650, { isFeatured: true, sold90: 46 }],
    ["kite-switch-kit", "accessories", "طقم مفاتيح تبديل Kite", "Kite Switch Kit", PHOTOS.keyboard, 850, { sold90: 119 }],
    ["lumen-mini-speaker", "smart-home", "سماعة Lumen Mini الذكية", "Lumen Mini Smart Speaker", PHOTOS.speaker, 1499, { compareAtPrice: 1799, isFeatured: true, sold90: 72 }],
    ["lumen-home-cam", "smart-home", "كاميرا Lumen المنزلية", "Lumen Home Camera", PHOTOS.homeCam, 1650, { inStock: false, sold90: 18 }],
  ],
});
