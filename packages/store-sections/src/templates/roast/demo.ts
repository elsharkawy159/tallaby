/**
 * Roast's demo store and its own content (`roast` with no niche pack): Bunn
 * House, a coffee roaster, the tree look's catalogue (Pexels, each checked by
 * eye 2026-10-20: roasted and green beans, a roaster, cezves and spices; no
 * people, hands or brand labels).
 *
 * Hero: the beans in the roaster (894695); bean to cup: the roaster from
 * above (4820812, wide); about: the beans pouring out of the roaster
 * (4820734). Dropped from the tree look: the ratings (no invented figures).
 * The theme's English name is kept out of its own copy ("roast level" stays
 * lower case).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  beansDark: pexels(16682442, 900),
  beansClose: pexels(30444143, 900),
  scoop: pexels(22938072, 900),
  cezve: pexels(27047830, 900),
  sandCezve: pexels(31330206, 900),
  greenHalves: pexels(7125599, 900),
  greenBeans: pexels(4815898, 900),
  roasterDrop: pexels(4820734, 900),
  roasterTop: pexels(4820812, 900),
  roasterTopWide: pexels(4820812, 1600),
  spices: pexels(458796, 900),
  heroRoaster: pexels(894695, 1600),
  heroRoasterTall: pexels(894695, 900),
};

/** Roast's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بن حبوب ومطحون", "Whole bean and ground coffee"),
    L("درجة التحميص في صفحة كل منتج", "The roast level on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("بن حبوب ومطحون وأدوات تحضير القهوة.", "Whole bean and ground coffee and brewing tools.") },
  hero: {
    alt: L("بن داخل المحمصة", "Beans in the roaster"),
    eyebrow: L("بن محمص", "Coffee beans"),
    title: L("بن حبوب ومطحون", "Whole bean and ground coffee"),
    line: L("بن تركي وإسبريسو وبن أخضر، مع درجة التحميص لكل منتج.", "Turkish, espresso and green coffee, with the roast level of each product."),
    cta: L("تسوّق البن", "Shop coffee"),
  },
  categories: { title: L("اختر قهوتك", "Choose your coffee") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("حبوب ومطحون بدرجات تحميص مختلفة.", "Whole and ground, in different roast levels.") } },
  banner: { alt: L("بن في المحمصة من أعلى", "Coffee in the roaster, from above") },
  features: {
    eyebrow: L("من الحبة إلى الفنجان", "Bean to cup"),
    title: L("كيف تختار قهوتك", "How to choose your coffee"),
    items: [
      { title: L("المنشأ", "Origin"), line: L("بلد البن ومنطقته في وصف كل منتج.", "Each coffee lists its country and region.") },
      { title: L("التحميص", "Light or dark"), line: L("درجة التحميص مذكورة لكل بن.", "Each coffee lists how dark it is roasted.") },
      { title: L("الطحن", "Grind"), line: L("حبوب كاملة، أو مطحون للتركي والإسبريسو.", "Whole beans, or ground for Turkish and espresso.") },
      { title: L("التحضير", "Brewing"), line: L("كنكة أو إسبريسو أو قهوة مقطرة.", "A cezve, espresso or filter.") },
    ],
  },
  trust: [
    { title: L("درجة التحميص واضحة", "Clear roast levels"), line: L("لكل بن درجة تحميصه", "Every coffee lists its roast") },
    { title: L("حبوب أو مطحون", "Whole or ground"), line: L("اختر ما يناسب طريقتك", "Pick what suits your brew") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اشترك ليصلك جديد البن", "Subscribe for new coffees"),
    line: L("محاصيل جديدة وطرق تحضير القهوة.", "New harvests and brewing guides."),
  },
  about: {
    line: L("بن محمص وبن أخضر وأدوات تحضير القهوة.", "Coffee beans, green beans and brewing tools."),
    alt: L("بن يخرج من المحمصة", "Beans pouring out of the roaster"),
    title: L("بن بدرجات تحميص مختلفة", "Coffee in every roast level"),
    text: L(
      "بن حبوب ومطحون، تركي وإسبريسو وبن أخضر، مع المنشأ ودرجة التحميص لكل منتج.\nولأي سؤال عن منتجاتنا، تواصل معنا.",
      "Whole bean and ground, Turkish, espresso and green coffee, with the origin and roast level of each product.\nFor any question about our products, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن نوع بن أو منتج.", "Ask about a coffee or a product.") },
  faq: {
    line: L("التحميص والطحن والطلب.", "Grinding, roast levels and ordering."),
    items: [
      { question: L("هل يتوفر البن مطحونًا؟", "Is the coffee available ground?"), answer: L("يذكر وصف كل منتج إن كان حبوبًا كاملة أو مطحونًا، ونوع الطحنة.", "Each product says whether it is whole bean or ground, and which grind.") },
      { question: L("كيف أحفظ البن؟", "How should I store coffee?"), answer: L("في علبة محكمة الغلق بعيدًا عن الضوء والحرارة.", "In a closed tin away from light and heat.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroRoaster, tall: PHOTOS.heroRoasterTall }, banner: PHOTOS.roasterTopWide, story: PHOTOS.roasterDrop },
};

export const DEMO = demoStore({
  name: L("بيت البن", "Bunn House"),
  description: L("بن حبوب ومطحون وأدوات تحضير القهوة.", "Whole bean and ground coffee and brewing tools."),
  categories: [
    ["beans", "بن حبوب", "Whole beans", PHOTOS.beansClose],
    ["turkish", "بن تركي", "Turkish coffee", PHOTOS.cezve],
    ["green", "بن أخضر", "Green beans", PHOTOS.greenHalves],
    ["pantry", "بهارات وأدوات", "Spices & tools", PHOTOS.spices],
    ["espresso", "إسبريسو", "Espresso", PHOTOS.beansDark],
    ["boxes", "علب القهوة", "Coffee boxes", PHOTOS.roasterTop],
  ],
  products: [
    ["ethiopia-sidamo", "beans", "إثيوبيا سيدامو ٢٥٠ جرام", "Ethiopia Sidamo, 250 g", PHOTOS.beansClose, 420, { isFeatured: true, sold90: 410 }],
    ["house-turkish-blend", "turkish", "خلطة البيت التركي ٥٠٠ جرام", "House Turkish Blend, 500 g", PHOTOS.cezve, 360, { sold90: 620 }],
    ["brazil-santos", "beans", "برازيل سانتوس كيلو", "Brazil Santos, 1 kg", PHOTOS.scoop, 980, { sold90: 88 }],
    ["espresso-roast", "espresso", "تحميص إسبريسو ٢٥٠ جرام", "Espresso Roast, 250 g", PHOTOS.beansDark, 390, { sold90: 120 }],
    ["green-arabica", "green", "أرابيكا أخضر كيلو", "Green Arabica, 1 kg", PHOTOS.greenBeans, 650, { sold90: 24 }],
    ["copper-cezve", "pantry", "كنكة نحاس", "Copper Cezve", PHOTOS.sandCezve, 450, { isFeatured: true, sold90: 61 }],
    ["spice-jar-set", "pantry", "طقم برطمانات بهارات", "Spice Jar Set", PHOTOS.spices, 220, { compareAtPrice: 260, sold90: 61 }],
    ["roasters-box", "boxes", "علبة المحمصة", "The Roaster’s Box", PHOTOS.roasterTop, 890, { compareAtPrice: 1020, inStock: false, sold90: 73 }],
  ],
});
