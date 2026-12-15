/**
 * Atheer's demo store and its own content (`electronics-luxe` with no niche
 * pack): Atheer, a calm audio and gadget shop, the tree look's catalogue
 * unchanged (Pexels, each checked by eye at full size 2026-10-28: white and
 * neutral studio shots of the products only, no people, no readable brand
 * logos, none used twice; the swaps are listed in the tree look's history).
 *
 * Hero: the poster of video 8004701 (white headphones on a metal stand; the
 * video itself is set in home.ts); story: the white desk 19513471; about:
 * the flat lay 6373177; banner: the headphones tile 34075324, wider.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no services promised.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  heroPoster: pexelsVideoPoster(8004701),
  whiteDesk: pexels(19513471, 1200),
  flatLay: pexels(6373177, 1200),
  banner: pexels(34075324, 1920),
  // Category cards.
  catHeadphones: pexels(34075324, 1200),
  catSpeakers: pexels(1034651, 1200),
  catPhone: pexels(914912, 1200),
  catComputers: pexels(129208, 1200),
  catWatches: pexels(12955888, 1200),
  catCameras: pexels(8959622, 1200),
};

/** Atheer's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("سماعات ومكبرات صوت وملحقات", "Headphones, speakers and accessories"),
    L("مواصفات واضحة لكل جهاز", "Clear specs for every device"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("أجهزة وملحقات مختارة بعناية.", "Carefully chosen devices and accessories.") },
  hero: {
    alt: L("سماعة بيضاء على حامل معدني", "White headphones on a metal stand"),
    eyebrow: L("مختارات الصوت", "The audio edit"),
    title: L("أجهزة صوت مختارة", "Carefully chosen audio"),
    line: L("سماعات ومكبرات صوت وملحقات مختارة بعناية.", "Carefully chosen headphones, speakers and accessories."),
    cta: L("اكتشف المختارات", "Explore the edit"),
  },
  categories: { title: L("تسوّق حسب الجهاز", "Shop by device") },
  products: {
    primary: { title: L("وصل حديثًا", "New in"), line: L("أحدث السماعات والأجهزة في المتجر.", "The latest headphones and devices in the shop.") },
  },
  story: {
    alt: L("لوحة مفاتيح وهاتف وماوس على مكتب أبيض", "A keyboard, phone and mouse on a white desk"),
    eyebrow: L("مع كل جهاز", "With every device"),
    title: L("تفاصيل واضحة لكل جهاز", "Clear details for every device"),
    text: L(
      "صور ومواصفات لكل منتج، والمنافذ والبطارية في وصف كل جهاز. ولأي سؤال، تواصل معنا.",
      "Photos and specs for every product, with the ports and battery in each description. For any question, contact us.",
    ),
    cta: L("تعرّف علينا", "About us"),
  },
  banner: {
    alt: L("سماعة رأس على خلفية فاتحة", "Headphones on a light background"),
    eyebrow: L("السماعات", "Headphones"),
    title: L("سماعات لكل يوم", "Headphones for every day"),
    line: L("سماعات رأس وأذن، سلكية ولاسلكية.", "Over-ear and in-ear, wired and wireless."),
    cta: L("تسوّق السماعات", "Shop headphones"),
  },
  newsletter: {
    title: L("اختر ما يهمك", "Choose what you want to hear about"),
    line: L("نرسل إليك جديد الأجهزة والملحقات فقط.", "We send you only new devices and accessories."),
    interests: [L("وصل حديثًا", "New in"), L("أفكار هدايا", "Gift ideas"), L("نصائح للاستخدام", "How-to tips")],
  },
  about: {
    line: L("أجهزة وملحقات مختارة بعناية.", "Carefully chosen devices and accessories."),
    alt: L("ساعة ذكية وهاتف ودفتر على خلفية سوداء", "A smartwatch, phone and notebook laid flat on black"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أجهزة مختارة بعناية", "Carefully chosen devices"),
    text: L(
      "سماعات ومكبرات صوت وملحقات وأجهزة، مع مواصفات واضحة لكل جهاز.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "Headphones, speakers, accessories and devices, with clear specs for every one.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تحتار بين جهازين؟ اسألنا.", "Torn between two devices? Ask us."),
  },
  faq: {
    line: L("المواصفات والتوافق والطلب.", "Specs, compatibility and ordering."),
    items: [
      {
        question: L("كيف أعرف أن الجهاز متوافق مع هاتفي؟", "How do I know a device works with my phone?"),
        answer: L("التوافق والمنافذ مذكورة في مواصفات كل جهاز. لأي سؤال، تواصل معنا.", "Compatibility and ports are listed in each device's specs. For any question, contact us."),
      },
      { question: L("أين أجد عمر البطارية؟", "Where do I find the battery life?"), answer: L("البطارية مذكورة في وصف كل جهاز.", "Each device's description lists its battery.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster }, banner: PHOTOS.banner, story: PHOTOS.whiteDesk, about: PHOTOS.flatLay },
};

export const DEMO = demoStore({
  name: L("أثير", "Atheer"),
  description: L("سماعات ومكبرات صوت وأجهزة مختارة بعناية.", "Carefully chosen headphones, speakers and devices."),
  categories: [
    ["headphones", "السماعات", "Headphones", PHOTOS.catHeadphones],
    ["speakers", "مكبرات الصوت", "Speakers", PHOTOS.catSpeakers],
    ["phone-accessories", "ملحقات الهاتف", "Phone accessories", PHOTOS.catPhone],
    ["computers", "اللابتوب والملحقات", "Laptops & peripherals", PHOTOS.catComputers],
    ["smartwatches", "الساعات الذكية", "Smartwatches", PHOTOS.catWatches],
    ["cameras", "الكاميرات", "Cameras", PHOTOS.catCameras],
  ],
  products: [
    // Headphones
    ["halo-on-ear-white", "headphones", "سماعة هالو Bluetooth بيضاء", "Halo On-Ear Bluetooth, White", P(3394650), 2450, { isFeatured: true, rating: 4.9, sold90: 112 }],
    ["pearl-true-wireless", "headphones", "سماعات أذن لاسلكية لؤلؤية", "Pearl True Wireless Earbuds", P(8380417), 2890, { compareAtPrice: 3290, rating: 4.8, sold90: 86 }],
    ["fold-wired-white", "headphones", "سماعة فولد سلكية قابلة للطي", "Fold Wired Headphones", P(9058878), 950, { rating: 4.5, sold90: 64 }],
    ["white-wireless-earbuds", "headphones", "سماعات أذن لاسلكية بيضاء", "White Wireless Earbuds", P(4812934), 1890, { rating: 4.7, sold90: 51 }],
    ["studio-stand-edition", "headphones", "سماعة استوديو بحامل ألومنيوم", "Studio Headphones with Aluminium Stand", P(27350775), 6900, { rating: 5, sold90: 23 }],
    ["midnight-over-ear", "headphones", "سماعة ميدنايت فوق الأذن", "Midnight Over-Ear Headphones", P(33034333), 4650, { rating: 4.8, sold90: 38 }],
    ["white-wired-earphones", "headphones", "سماعة أذن سلكية بيضاء", "White Wired Earphones", P(14272792), 390, { rating: 4.6, sold90: 29 }],
    ["monitor-pro-black", "headphones", "سماعة مونيتور برو سوداء", "Monitor Pro Studio Headphones, Black", P(12266869), 4200, { rating: 4.9, sold90: 17, inStock: false }],
    // Speakers
    ["orbit-wood-speaker", "speakers", "مكبر صوت أوربت بإطار خشبي", "Orbit Wood-Trim Speaker", P(9842750), 1850, { rating: 4.8, sold90: 47 }],
    ["pebble-mini-chalk", "speakers", "مكبر صوت بيبل ميني طباشيري", "Pebble Mini Smart Speaker, Chalk", P(4132534), 1450, { rating: 4.6, sold90: 73 }],
    ["globe-smart-speaker", "speakers", "مكبر صوت جلوب ذكي", "Globe Smart Speaker", P(14309809), 2650, { isFeatured: true, compareAtPrice: 2990, rating: 4.7, sold90: 172 }],
    ["pearl-fabric-speaker", "speakers", "مكبر صوت بيرل بغطاء قماشي", "Pearl Fabric Wireless Speaker", P(11103381), 2200, { rating: 4.8, sold90: 34 }],
    ["graphite-travel-speaker", "speakers", "مكبر صوت للسفر جرافيت", "Graphite Travel Speaker", P(7772558), 1290, { rating: 4.5, sold90: 58 }],
    ["linen-tower-speaker", "speakers", "مكبر صوت برجي بغطاء كتان", "Linen Tower Speaker", P(11337255), 2100, { rating: 4.7, sold90: 19 }],
    ["denim-mini-speaker", "speakers", "مكبر صوت ميني دينم", "Denim Mini Smart Speaker", P(36326800), 1550, { rating: 4.6, sold90: 15 }],
    ["dot-light-speaker", "speakers", "مكبر صوت دوت بإضاءة", "Dot Mini Speaker with Lights", P(1072851), 1350, { rating: 4.4, sold90: 27 }],
    // Phone accessories
    ["usb-c-hub", "phone-accessories", "موزع USB-C متعدد المنافذ", "USB-C Multiport Hub", P(20076003), 1450, { rating: 4.8, sold90: 140 }],
    ["dual-charger-set", "phone-accessories", "طقم شواحن USB-C مزدوج", "Dual USB-C Charger Set", P(16886332), 1250, { isFeatured: true, rating: 4.9, sold90: 168 }],
    ["marble-wireless-pad", "phone-accessories", "شاحن لاسلكي رخامي وذهبي", "Marble Wireless Charging Pad", P(5961044), 1150, { compareAtPrice: 1350, rating: 4.7, sold90: 66 }],
    ["compact-wall-charger", "phone-accessories", "شاحن حائط صغير", "Compact Wall Charger", P(3921708), 450, { rating: 4.6, sold90: 120 }],
    ["white-usb-cable", "phone-accessories", "كابل USB أبيض ١ متر", "White USB Cable, 1 m", P(12997239), 190, { rating: 4.5, sold90: 118 }],
    ["bamboo-phone-stand", "phone-accessories", "حامل هاتف من البامبو", "Bamboo Phone Stand", P(4065883), 350, { rating: 4.8, sold90: 54 }],
    ["bamboo-phone-dock", "phone-accessories", "قاعدة هاتف من البامبو", "Bamboo Phone Dock", P(6373077), 420, { rating: 4.7, sold90: 31 }],
    ["white-cable-set", "phone-accessories", "طقم كابلات شحن أبيض", "White Charging Cable Set", P(5208832), 520, { rating: 4.4, sold90: 47 }],
    // Laptops & peripherals
    ["air-13-laptop", "computers", "لابتوب إير ١٣ بوصة", "Air 13in Ultra-Thin Laptop", P(8534378), 48900, { isFeatured: true, rating: 4.9, sold90: 165 }],
    ["silver-14-laptop", "computers", "لابتوب ١٤ بوصة فضي", "14in Silver Laptop", P(8532637), 39500, { rating: 4.7, sold90: 26 }],
    ["slim-white-laptop", "computers", "لابتوب نحيف إصدار أبيض", "Slim Laptop, White Edition", P(10655906), 42900, { compareAtPrice: 45900, rating: 4.8, sold90: 14 }],
    ["creator-16-laptop", "computers", "لابتوب كرييتور ١٦ بوصة مع ماوس", "Creator 16in Laptop with Mouse", P(12951088), 72500, { rating: 5, sold90: 9 }],
    ["wired-usb-mouse", "computers", "ماوس USB سلكي", "Wired USB Mouse", P(20510003), 290, { rating: 4.5, sold90: 104 }],
    ["business-laptop-set", "computers", "لابتوب للأعمال مع ماوس لاسلكي", "Business Laptop with Wireless Mouse", P(16645416), 31900, { rating: 4.6, sold90: 18 }],
    ["white-wireless-mouse", "computers", "ماوس لاسلكي أبيض", "White Wireless Mouse", P(34396238), 1650, { rating: 4.7, sold90: 61 }],
    ["compact-mech-keyboard", "computers", "لوحة مفاتيح ميكانيكية صغيرة سوداء", "Compact Mechanical Keyboard, Black", P(11382767), 3400, { rating: 4.8, sold90: 37 }],
    // Smartwatches
    ["sport-watch-white", "smartwatches", "ساعة ذكية بحزام رياضي أبيض", "Smartwatch, White Sport Band", P(29730990), 8900, { rating: 4.8, sold90: 44 }],
    ["mesh-band-watch", "smartwatches", "ساعة ذكية بحزام شبكي", "Smartwatch, Mesh Band", P(9142237), 10500, { isFeatured: true, rating: 4.9, sold90: 178 }],
    ["black-watch-charger", "smartwatches", "ساعة ذكية سوداء بشاحن مغناطيسي", "Black Smartwatch with Magnetic Charger", P(1334602), 7900, { compareAtPrice: 8900, rating: 4.6, sold90: 33 }],
    ["metal-band-watch", "smartwatches", "ساعة ذكية بحزام معدن أسود", "Smartwatch, Black Metal Band", P(3646165), 11200, { rating: 4.7, sold90: 12 }],
    // Cameras
    ["white-mirrorless-kit", "cameras", "كاميرا بدون مرآة بيضاء مع عدسة", "White Mirrorless Camera with Kit Lens", P(4540452), 24500, { rating: 4.8, sold90: 16 }],
    ["blush-instant-camera", "cameras", "كاميرا فورية وردية", "Instant Camera, Blush", P(17378226), 3900, { rating: 4.7, sold90: 39 }],
    ["dslr-zoom-kit", "cameras", "كاميرا DSLR بعدسة زووم", "DSLR with Zoom Lens", P(6891485), 36900, { rating: 4.9, sold90: 8 }],
    ["portrait-prime-lens", "cameras", "عدسة ثابتة للصور الشخصية", "Portrait Prime Lens", P(34956920), 18900, { rating: 4.5, sold90: 11 }],
  ],
});
