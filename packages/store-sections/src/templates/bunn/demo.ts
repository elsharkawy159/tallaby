/**
 * Bunn's demo store and its own content (`bunn` with no niche pack): Bunn
 * Lab, single-origin coffee and brewing gear, the tree look's catalogue
 * (Pexels, each checked by eye 2026-10-21: roasted beans close up and in a
 * pile, dark espresso beans, a Turkish coffee cup, green beans, a pour-over
 * dripper, moka pots on a shelf, kettles on a stove, vintage hand grinders
 * and a cappuccino; no people, no hands, no logos).
 *
 * Collage: the beans close up (33015766), the pour-over dripper and the
 * moka pots, numbered like a lab's samples. Story and about: the hand grinders
 * (13490220). Dropped from the tree look: the customer chat messages and
 * the ratings (no invented quotes or figures), and "Bunn points".
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  beansClose: pexels(33015766, 1600),
  beansPile: pexels(4157763, 900),
  espressoBeans: pexels(36343666, 900),
  turkishCup: pexels(38523136, 900),
  greenBeans: pexels(7125599, 900),
  dripper: pexels(6775603, 900),
  mokaPots: pexels(10880512, 900),
  kettles: pexels(12974474, 900),
  grinders: pexels(13490220, 900),
  grindersWide: pexels(13490220, 1600),
  cappuccino: pexels(27860686, 900),
};

/** Bunn's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بن من منشأ واحد وأدوات التحضير", "Single-origin coffee and brewing gear"),
    L("المنشأ ودرجة التحميص لكل نوع", "Origin and roast level for every coffee"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("بن من منشأ واحد وأدوات تحضير القهوة.", "Single-origin coffee and brewing gear.") },
  hero: {
    alt: L("حبوب بن محمصة عن قرب", "Roasted coffee beans up close"),
    eyebrow: L("بن حبوب", "Whole beans"),
    title: L("بن من منشأ واحد", "Single-origin coffee"),
    line: L("تحميص فاتح ومتوسط، حبوبًا أو مطحونًا.", "Light and medium roasts, whole bean or ground."),
    cta: L("تسوّق البن", "Shop coffee"),
  },
  slides: [
    {
      alt: L("قمع تقطير V60 على إبريق", "A V60 dripper on a carafe"),
      eyebrow: L("أدوات التحضير", "Brewing gear"),
      title: L("أدوات التقطير", "Pour-over gear"),
      line: L("قمع وفلاتر وأباريق.", "Drippers, filters and carafes."),
      cta: L("تسوّق الأدوات", "Shop gear"),
    },
    {
      alt: L("أباريق موكا على رف", "Moka pots on a shelf"),
      eyebrow: L("موكا", "Moka"),
      title: L("أباريق الموكا", "Moka pots"),
      line: L("بأحجام مختلفة.", "In several sizes."),
      cta: L("تسوّق الآن", "Shop now"),
    },
  ],
  categories: { title: L("عمّ تبحث؟", "What are you looking for?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("أنواع البن والأدوات الأكثر طلبًا.", "The coffees and tools people order most.") } },
  features: {
    eyebrow: L("طريقة التحضير", "Brewing guide"),
    title: L("من البن إلى الفنجان", "From bean to cup"),
    items: [
      { title: L("V60", "V60"), line: L("١٥ جرام بن و٢٥٠ مل ماء على ٩٣ درجة.", "15 g coffee, 250 ml water at 93°C.") },
      { title: L("موكا", "Moka"), line: L("املأ حتى الصمام، على نار متوسطة.", "Fill to the valve, medium heat.") },
      { title: L("تركي", "Turkish"), line: L("ملعقة ممتلئة لكل فنجان.", "One heaped spoon per cup.") },
      { title: L("المكبس الفرنسي", "French press"), line: L("طحنة خشنة و٤ دقائق قبل الضغط.", "Coarse grind and four minutes before you press.") },
    ],
  },
  story: {
    alt: L("مطاحن قهوة يدوية على طاولة", "Hand coffee grinders on a table"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("بن من منشأ واحد", "Single-origin coffee"),
    text: L("نختار بنًا من منشأ واحد بتحميص فاتح ومتوسط، ونكتب تفاصيل كل نوع بوضوح.", "We choose single-origin coffee in light and medium roasts and describe each one clearly."),
    cta: L("اعرف المزيد", "Read more"),
  },
  newsletter: {
    title: L("اعرف أنواع البن الجديدة", "Hear about new coffees"),
    line: L("نراسلك عند وصول بن جديد وطرق تحضير.", "We write when new coffees and brewing guides arrive."),
  },
  about: {
    line: L("بن مختص وأدوات تحضير القهوة.", "Specialty coffee and brewing gear."),
    alt: L("مطاحن قهوة يدوية على طاولة", "Hand coffee grinders on a table"),
    title: L("بن من منشأ واحد", "Single-origin coffee"),
    text: L(
      "نختار بنًا من منشأ واحد بتحميص فاتح ومتوسط، ونكتب تفاصيل كل نوع بوضوح.\nولأي سؤال عن منتجاتنا، تواصل معنا.",
      "We choose single-origin coffee in light and medium roasts and describe each one clearly.\nFor any question about our products, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن تحميص أو طحنة.", "Ask about a roast or a grind.") },
  faq: {
    line: L("التحميص والطحن وطرق التحضير.", "Roasting, grinding and brewing."),
    items: [
      { question: L("هل يتوفر البن مطحونًا؟", "Is the coffee available ground?"), answer: L("اختر الحبوب الكاملة أو الطحنة المناسبة من خيارات المنتج إن توفرت.", "Choose whole bean or a grind from the product options where available.") },
      { question: L("أين أجد منشأ البن؟", "Where do I find a coffee's origin?"), answer: L("المنشأ ودرجة التحميص في صفحة كل نوع.", "The origin and roast level are on every coffee's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.beansClose, tall: PHOTOS.beansClose }, slides: [PHOTOS.dripper, PHOTOS.mokaPots], story: PHOTOS.grindersWide },
};

export const DEMO = demoStore({
  name: L("بن لاب", "Bunn Lab"),
  description: L("بن من منشأ واحد وأدوات تحضير القهوة.", "Single-origin coffee and brewing gear."),
  categories: [
    ["beans", "بن", "Beans", PHOTOS.beansClose],
    ["turkish", "تركي", "Turkish", PHOTOS.turkishCup],
    ["brewing", "أدوات التحضير", "Brewing gear", PHOTOS.dripper],
    ["espresso", "إسبريسو", "Espresso", PHOTOS.espressoBeans],
    ["green", "بن أخضر", "Green beans", PHOTOS.greenBeans],
    ["grinders", "مطاحن", "Grinders", PHOTOS.grinders],
    ["kettles", "غلايات", "Kettles", PHOTOS.kettles],
    ["cups", "فناجين", "Cups", PHOTOS.cappuccino],
  ],
  products: [
    ["ethiopia-sidamo", "beans", "إثيوبيا سيدامو ٢٥٠ جم", "Ethiopia Sidamo, 250 g", PHOTOS.beansClose, 420, { isFeatured: true, sold90: 180 }],
    ["colombia-huila", "beans", "كولومبيا هويلا ٢٥٠ جم", "Colombia Huila, 250 g", PHOTOS.beansPile, 440, { sold90: 150 }],
    ["brazil-santos", "beans", "البرازيل سانتوس ٢٥٠ جم", "Brazil Santos, 250 g", PHOTOS.espressoBeans, 380, { sold90: 110 }],
    ["green-arabica-250g", "beans", "أرابيكا خضراء للتحميص المنزلي ٢٥٠ جم", "Green Arabica for Home Roasting, 250 g", PHOTOS.greenBeans, 220, { sold90: 26 }],
    ["house-turkish", "turkish", "بن تركي بالحبهان ٥٠٠ جم", "House Turkish with Cardamom, 500 g", PHOTOS.turkishCup, 360, { sold90: 220 }],
    ["green-arabica", "green", "أرابيكا أخضر ١ كيلو", "Green Arabica, 1 kg", PHOTOS.greenBeans, 780, { compareAtPrice: 900, sold90: 30 }],
    ["espresso-blend", "espresso", "خلطة إسبريسو ٢٥٠ جم", "Espresso Blend, 250 g", PHOTOS.espressoBeans, 390, { sold90: 120 }],
    ["cappuccino-cup", "cups", "فنجان كابتشينو سيراميك", "Ceramic Cappuccino Cup", PHOTOS.cappuccino, 190, { sold90: 90 }],
    ["pour-over-dripper", "brewing", "قمع تقطير V60", "V60 Pour-Over Dripper", PHOTOS.dripper, 650, { sold90: 40 }],
    ["moka-pot", "brewing", "إبريق موكا ٣ فناجين", "Moka Pot, 3 cups", PHOTOS.mokaPots, 900, { sold90: 34 }],
    ["gooseneck-kettle", "kettles", "غلاية بصنبور رفيع", "Gooseneck Kettle", PHOTOS.kettles, 1250, { inStock: false, sold90: 18 }],
    ["hand-grinder", "grinders", "مطحنة يدوية", "Hand Grinder", PHOTOS.grinders, 1100, { sold90: 22 }],
  ],
});
