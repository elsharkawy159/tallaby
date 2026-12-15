/**
 * Kabl's demo store and its own content (`kabl` with no niche pack): Kabl
 * Store, the tree look's catalogue unchanged (Pexels, each checked by eye
 * 2026-10-21: wall chargers, power banks, cables on marble and wood, a vent
 * mount and a phone on a dashboard mount; no people, hands or logos).
 *
 * Hero: the flat lay 3921710 (a charger and cables, the tree look's about
 * photo), story and about the same, as before. Banner: the orange cable
 * 4219863 at full width. The tree look's buyer quotes, its "visit the shop"
 * card (an address and opening hours are the seller's facts) and its finder
 * are gone: a template carries no invented quotes and no facts of a store.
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
  dualCharger: pexels(4865059, 900),
  whiteCharger: pexels(35921904, 900),
  usbCharger: pexels(36012993, 900),
  slimBank: pexels(3921696, 900),
  solarBank: pexels(518530, 900),
  miniSticks: pexels(38649063, 900),
  ventMount: pexels(13536013, 900),
  dashMount: pexels(10731974, 900),
  cableC: pexels(3921711, 900),
  cableOrange: pexels(4219863, 900),
  cableOrangeWide: pexels(4219863, 1600),
  cableWhite: pexels(914915, 900),
  flatLay: pexels(3921710),
  flatLayWide: pexels(3921710, 1920),
};

/** Kabl Store's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شواحن وأسلاك شحن لكل الأجهزة", "Chargers and cables for every device"),
    L("القدرة ونوع المنفذ في صفحة كل منتج", "Watts and port on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  labels: { search: L("ابحث عن USB-C، ٦٥ وات، شاحن سيارة…", "Search USB-C, 65W, car charger…") },
  footer: { line: L("شواحن وأسلاك شحن وباور بانك بمواصفات واضحة.", "Chargers, cables and power banks with clear specs.") },
  hero: {
    alt: L("شاحن وأسلاك شحن على سطح فاتح", "A charger and cables on a light surface"),
    eyebrow: L("شواحن وأسلاك شحن", "Chargers and cables"),
    title: L("ماذا تريد أن تشحن؟", "What do you need to charge?"),
    line: L("ابحث بموديل الهاتف أو الوات أو نوع السلك.", "Search by phone model, watts or cable type."),
    cta: L("تسوّق الشواحن", "Shop chargers"),
  },
  categories: { title: L("تسوّق حسب النوع", "Shop by type") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الشواحن وأسلاك الشحن الأكثر طلبًا في المتجر.", "The chargers and cables people order most.") } },
  features: {
    eyebrow: L("المواصفات", "Specs"),
    title: L("ما تجده في صفحة كل منتج", "What every product page lists"),
    items: [
      { title: L("القدرة بالوات", "Watts"), line: L("قدرة كل شاحن مكتوبة في صفحته.", "Each charger's page gives its wattage.") },
      { title: L("نوع المنفذ", "Port type"), line: L("USB-C أو USB-A أو Lightning.", "USB-C, USB-A or Lightning.") },
      { title: L("طول السلك", "Cable length"), line: L("طول كل سلك بالمتر.", "Each cable's length in metres.") },
      { title: L("السعة", "Capacity"), line: L("سعة كل باور بانك في صفحته.", "Each power bank's page gives its capacity.") },
    ],
  },
  banner: {
    alt: L("سلك USB برتقالي ملفوف", "A coiled orange USB cable"),
    eyebrow: L("أسلاك الشحن", "Cables"),
    title: L("سلك شحن بالطول المناسب", "A cable at the right length"),
    line: L("أسلاك USB-C وUSB-A بأطوال مختلفة.", "USB-C and USB-A cables in different lengths."),
    cta: L("تسوّق أسلاك الشحن", "Shop cables"),
  },
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول شاحن أو سلك جديد.", "We write when a new charger or cable arrives."),
  },
  about: {
    line: L("شواحن وأسلاك شحن بمواصفات واضحة.", "Chargers and cables with clear specs."),
    alt: L("شاحن أبيض وسلك USB-C على رخام", "A white charger and a USB-C cable on marble"),
    title: L("شواحن وأسلاك شحن مختارة بعناية", "Chargers and cables chosen with care"),
    text: L(
      "نعرض لكل شاحن وسلك قدرته بالوات ونوع المنفذ والأجهزة التي تناسبه.\nولأي سؤال عن التوافق، تواصل معنا.",
      "Every charger and cable shows its watts, port type and the devices it suits.\nFor any question about compatibility, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("أرسل لنا موديل هاتفك لنساعدك في اختيار الشاحن المناسب.", "Send us your phone model and we will help you pick the right charger."),
  },
  faq: {
    line: L("الوات والتوافق والطلب.", "Watts, compatibility and ordering."),
    items: [
      {
        question: L("كيف أعرف أن الشاحن يناسب هاتفي؟", "How do I know a charger fits my phone?"),
        answer: L("تجد نوع المنفذ والقدرة بالوات في صفحة كل منتج، ويمكنك التواصل معنا لأي سؤال.", "The port type and watts are on every product page, and you can contact us with any question."),
      },
      { question: L("أين أجد طول السلك؟", "Where do I find a cable's length?"), answer: L("طول كل سلك مذكور في صفحته.", "Each cable's page lists its length.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.flatLayWide, tall: PHOTOS.flatLay }, banner: PHOTOS.cableOrangeWide, story: PHOTOS.flatLay },
};

export const DEMO = demoStore({
  name: L("كابل ستور", "Kabl Store"),
  description: L("شواحن وكابلات بمواصفات واضحة.", "Chargers and cables with clear specs."),
  categories: [
    ["chargers", "شواحن", "Chargers", PHOTOS.dualCharger],
    ["power", "شواحن متنقلة", "Power banks", PHOTOS.slimBank],
    ["car", "للسيارة", "For the car", PHOTOS.dashMount],
    ["cables", "كابلات", "Cables", PHOTOS.cableOrange],
    ["kits", "أطقم", "Bundles", PHOTOS.flatLay],
  ],
  products: [
    ["dual-usb-c-charger-35w", "chargers", "شاحن USB-C مزدوج ٣٥ وات", "Dual USB-C Charger 35W", PHOTOS.dualCharger, 390, { isFeatured: true, rating: 4.8, sold90: 410 }],
    ["slim-20k-power-bank", "power", "باور بانك سليم 20K", "Slim 20K Power Bank", PHOTOS.slimBank, 1080, { sold90: 220 }],
    ["solar-power-bank", "power", "باور بانك بالطاقة الشمسية", "Solar Power Bank", PHOTOS.solarBank, 1290, { rating: 4.6, sold90: 64 }],
    ["car-mount-360", "car", "حامل عربية ٣٦٠°", "360° Car Mount", PHOTOS.dashMount, 420, { sold90: 301 }],
    ["mini-power-stick", "power", "باور ستيك ميني", "Mini Power Stick", PHOTOS.miniSticks, 480, { compareAtPrice: 560, sold90: 61 }],
    ["fast-charger-20w", "chargers", "شاحن سريع ٢٠ وات", "20W Fast Charger", PHOTOS.whiteCharger, 290, { sold90: 180 }],
    // A fourth charger, so the category carousel (the 1st category) shows a full row.
    ["wall-charger-usb-c-cable", "chargers", "شاحن حائط مع كابل USB-C", "Wall Charger with USB-C Cable", PHOTOS.flatLay, 340, { sold90: 58 }],
    ["usb-a-charger", "chargers", "شاحن USB-A مع كابل", "USB-A Charger with Cable", PHOTOS.usbCharger, 220, { compareAtPrice: 260, sold90: 95 }],
    ["magnetic-vent-mount", "car", "حامل مغناطيس للتكييف", "Magnetic Vent Mount", PHOTOS.ventMount, 350, { sold90: 140 }],
    ["braided-usb-c-cable", "cables", "كابل USB-C مضفّر", "Braided USB-C Cable", PHOTOS.cableC, 260, { isFeatured: true, rating: 4.9, sold90: 260 }],
    ["usb-cable-2m", "cables", "كابل USB برتقالي ٢ متر", "2 m Orange USB Cable", PHOTOS.cableOrange, 180, { sold90: 120 }],
    ["usb-cable-1m", "cables", "كابل USB أبيض ١ متر", "1 m White USB Cable", PHOTOS.cableWhite, 120, { inStock: false, sold90: 70 }],
    ["charger-cable-bundle", "kits", "طقم شاحن وكابل", "Charger & Cable Bundle", PHOTOS.flatLay, 490, { compareAtPrice: 580, sold90: 86 }],
  ],
});
