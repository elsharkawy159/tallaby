/**
 * Zaki's demo store and its own content (`zaki` with no niche pack): Beit
 * Zaki, a TV and smart home shop, the tree look's catalogue unchanged
 * (Pexels, each checked by eye 2026-10-21: wall-mounted TVs in empty living
 * rooms, indoor cameras, a smart plug, a smart home set, routers, a smart
 * speaker, a power bank and a charger; no people, no hands, no logos).
 *
 * Hero: the TV over a wooden console 6020432; story and about: the lounge
 * 39338464; banner: the smart home set 29292011 (its category tile, wider).
 * The tree look's installation price menu and warranty plans are gone: a
 * template states no prices or warranty terms the seller has not set.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  tvConsole: pexels(6020432),
  tvLounge: pexels(39338464),
  tv43: pexels(10078142, 900),
  tv55: pexels(6636297, 900),
  smartKit: pexels(29292011, 900),
  smartKitWide: pexels(29292011, 1600),
  smartPlug: pexels(4148576, 900),
  camera: pexels(33104381, 900),
  panCamera: pexels(28940577, 900),
  router: pexels(29711663, 900),
  speaker: pexels(4132542, 900),
  powerBank: pexels(3921705, 900),
  charger: pexels(35921904, 900),
};

/** Zaki's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شاشات وأجهزة منزل ذكي", "TVs and smart home devices"),
    L("المواصفات والتوافق في صفحة كل جهاز", "Specs and compatibility on every device page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("شاشات وأجهزة استقبال وكاميرات وأجهزة منزل ذكي.", "TVs, TV boxes, cameras and smart home devices.") },
  hero: {
    alt: L("شاشة على الحائط فوق طاولة خشب", "A wall-mounted TV over a wooden console"),
    eyebrow: L("شاشات وأجهزة ذكية", "TVs and smart devices"),
    title: L("شاشات ذكية وأجهزة للمنزل", "Smart TVs and home devices"),
    line: L("شاشات وأجهزة استقبال وكاميرات وأجهزة منزل ذكي بمواصفات واضحة.", "TVs, TV boxes, cameras and smart home devices with clear specs."),
    cta: L("تسوّق الأجهزة", "Shop devices"),
  },
  categories: { title: L("المنزل الذكي", "The smart home") },
  products: {
    primary: {
      title: L("أجهزة مختارة", "Featured devices"),
      line: L("شاشات وكاميرات وأجهزة منزل ذكي.", "TVs, cameras and smart home devices."),
    },
  },
  features: {
    eyebrow: L("المواصفات", "Specs"),
    title: L("ما نذكره لكل جهاز", "What we list for every device"),
    line: L("تفاصيل تساعدك على اختيار الجهاز المناسب.", "Details that help you pick the right device."),
    items: [
      { title: L("المقاس والأبعاد", "Size"), line: L("مقاس الشاشة وأبعاد الجهاز.", "Screen size and the device's dimensions.") },
      { title: L("التوافق", "Compatibility"), line: L("الشبكة والتطبيق والأجهزة التي يعمل معها.", "The network, app and devices it works with.") },
      { title: L("المنافذ", "Ports"), line: L("المنافذ ونوع الكابل.", "Ports and cable type.") },
      { title: L("محتويات العلبة", "In the box"), line: L("ما يأتي مع الجهاز في العلبة.", "What comes in the box.") },
    ],
  },
  banner: {
    alt: L("مجموعة أجهزة منزل ذكي على سطح فاتح", "A smart home starter set on a light surface"),
    eyebrow: L("المنزل الذكي", "Smart home"),
    title: L("ابدأ بيتك الذكي", "Start your smart home"),
    line: L("قوابس وكاميرات ومكبرات صوت تعمل من هاتفك.", "Plugs, cameras and speakers you run from your phone."),
    cta: L("تسوّق المنزل الذكي", "Shop smart home"),
  },
  newsletter: {
    title: L("جديد الأجهزة", "New devices"),
    line: L("نصائح للمنزل الذكي وأحدث الأجهزة.", "Smart home tips and new devices."),
  },
  about: {
    line: L("شاشات وأجهزة استقبال وحوامل وأجهزة منزل ذكي.", "TVs, TV boxes, mounts and smart home devices."),
    alt: L("غرفة معيشة بها شاشة على الحائط وسماعات", "A living room with a wall-mounted TV and speakers"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أجهزة بمواصفات واضحة", "Devices with clear specs"),
    text: L(
      "نختار الشاشات وأجهزة المنزل الذكي، ونعرض مواصفات كل جهاز وتوافقه بوضوح.\nتواصل معنا لأي سؤال قبل الشراء.",
      "We pick TVs and smart home devices and show each one's specs and compatibility clearly.\nContact us with any question before you buy.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي جهاز قبل الطلب.", "Ask us about any device before you order."),
  },
  faq: {
    line: L("الأجهزة والطلبات والدفع.", "Devices, orders and payment."),
    items: [
      {
        question: L("كيف أعرف أن الجهاز يناسب شبكتي؟", "How do I know a device works with my network?"),
        answer: L("المتطلبات والتوافق مكتوبة في صفحة كل منتج، وتواصل معنا لأي سؤال.", "Requirements and compatibility are on every product page; contact us with any question."),
      },
      {
        question: L("هل الحامل مرفق مع الشاشة؟", "Does the TV come with a mount?"),
        answer: L("محتويات العلبة مكتوبة في صفحة كل منتج.", "What is in the box is listed on every product page."),
      },
      {
        question: L("كيف أختار مقاس الشاشة؟", "How do I choose a screen size?"),
        answer: L("قِس المسافة بين مكان الجلوس والشاشة، وراجع الأبعاد في صفحة المنتج.", "Measure the distance from your seat to the screen and check the size on the product page."),
      },
      {
        question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"),
        answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout."),
      },
      {
        question: L("ما طرق الدفع المتاحة؟", "Which payment methods are available?"),
        answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "Available payment methods are shown at checkout."),
      },
    ],
  },
  photos: { hero: { wide: PHOTOS.tvConsole, tall: PHOTOS.tvConsole }, banner: PHOTOS.smartKitWide, story: PHOTOS.tvLounge },
};

export const DEMO = demoStore({
  name: L("بيت زكي", "Beit Zaki"),
  description: L("شاشات وأجهزة استقبال وحوامل وأجهزة منزل ذكي.", "TVs, TV boxes, mounts and smart home devices."),
  categories: [
    ["tv", "التلفزيون", "TV", PHOTOS.tv43],
    ["smart", "المنزل الذكي", "Smart home", PHOTOS.smartKit],
    ["wifi", "الشبكات", "Wi-Fi", PHOTOS.router],
    ["power", "الطاقة", "Power", PHOTOS.powerBank],
    ["cameras", "الكاميرات", "Cameras", PHOTOS.camera],
    ["audio", "الصوت", "Audio", PHOTOS.speaker],
    ["chargers", "الشواحن", "Chargers", PHOTOS.charger],
  ],
  products: [
    ["smart-tv-43", "tv", "شاشة ذكية ٤٣ بوصة", "43-inch Smart TV", PHOTOS.tv43, 11900, { isFeatured: true, rating: 4.6, sold90: 60 }],
    ["smart-tv-55", "tv", "شاشة ذكية ٥٥ بوصة", "55-inch Smart TV", PHOTOS.tv55, 18900, { isFeatured: true, compareAtPrice: 20500, sold90: 34 }],
    ["smart-home-kit", "smart", "باقة المنزل الذكي", "Smart Home Starter Kit", PHOTOS.smartKit, 2450, { isFeatured: true, sold90: 48 }],
    ["wifi-smart-plug", "smart", "قابس ذكي Wi-Fi", "Wi-Fi Smart Plug", PHOTOS.smartPlug, 390, { sold90: 150 }],
    ["indoor-camera", "cameras", "كاميرا داخلية Wi-Fi", "Indoor Wi-Fi Camera", PHOTOS.camera, 990, { rating: 4.7, sold90: 90 }],
    ["pan-camera-360", "cameras", "كاميرا دوّارة ٣٦٠°", "360° Pan Camera", PHOTOS.panCamera, 1290, { compareAtPrice: 1450, sold90: 70 }],
    ["wifi-6-router", "wifi", "راوتر Wi-Fi 6", "Wi-Fi 6 Router", PHOTOS.router, 2100, { isFeatured: true, sold90: 55 }],
    ["mini-smart-speaker", "audio", "مكبر صوت ذكي صغير", "Mini Smart Speaker", PHOTOS.speaker, 1450, { inStock: false, sold90: 20 }],
    ["maggo-10k-power-bank", "power", "شاحن متنقل MagGo 10K", "MagGo 10K Power Bank", PHOTOS.powerBank, 1835, { sold90: 40 }],
    ["dual-usb-c-charger", "chargers", "شاحن USB-C مزدوج", "Dual USB-C Charger", PHOTOS.charger, 390, { compareAtPrice: 460, sold90: 210 }],
    // Two more TVs, so the TV carousel fills its row of four.
    ["smart-tv-50", "tv", "شاشة ذكية ٥٠ بوصة", "50-inch Smart TV", pexels(6020432, 900), 15400, { sold90: 16 }],
    ["smart-tv-65", "tv", "شاشة ذكية ٦٥ بوصة", "65-inch Smart TV", pexels(39338464, 900), 24900, { sold90: 14 }],
  ],
});
