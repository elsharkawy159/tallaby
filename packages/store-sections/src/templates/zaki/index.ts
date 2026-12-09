/**
 * Zaki (template 57, smart home and TV; Claude Design "Storefront
 * Templates"): pale green-grey paper, deep green ink, a teal for actions and
 * a warm yellow highlight, Noto Kufi Arabic throughout and 14px corners. An
 * installer's shop: smart TV in an afternoon, the categories, devices we
 * install, installation prices, most installed, extend your warranty, one
 * category as a carousel (v6, owner 2026-11-25) and questions.
 * Built from section library designs (`fromLibrary`).
 *
 * Photos: Pexels, each checked by eye (2026-10-21): wall-mounted TVs in empty
 * living rooms, indoor cameras, a smart plug, a smart home set, routers, a
 * smart speaker, a power bank and a charger. No people, no hands, no logos.
 *
 * Edition-ready (ROADMAP F-90, `../editions/README.md`): the sections are
 * built by `look(content, journey)`, and `DEFAULT_CONTENT` with `DEMO` is
 * Beit Zaki itself. The output is unchanged from before the conversion
 * (`../editions/look-guard.test.ts`), so the version stays as it was.
 *
 * Niche content kit (F-139e5): every slot the look requires is a kit slot:
 * the hero's second button is `hero.cta2`, the logo mark's short name
 * `storeShort`, the home's five questions `faq.items.0..4`. Not in the kit,
 * so optional: the installer's services (the price menu and the warranty
 * plans, `SERVICE_KEYS`, all or none, with the best-sellers rail between
 * them, whose `rows.0` falls back to the look's own words). Without them the
 * kit's wide banner (`banner` with `photos.banner`) sits between the grid
 * and the category carousel; without both, the carousel is left out, so it
 * never touches the grid.
 */
import { getDesign, type Design } from "../../designs";
import { L } from "../../designs/_kit";
import { fromLibrary, type LibraryPatch } from "../_library";
import { aboutStory, contactPage, faqPage, pageHeader } from "../_pages";
import { copyrightLine, editionTemplate, initialOf, primaryHref, type LookParts } from "../editions/apply";
import type { LookContent, LookDefaults, LookJourney } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import { templatePreview } from "../preview";

export const ZAKI_KEY = "zaki";

const lib = (id: string, patch: LibraryPatch = {}): Design => fromLibrary(ZAKI_KEY, getDesign(id)!, { corners: 14, ...patch });

const SHOP = "/products";
const NEW = "/products?sort=newest";
const BEST = "/products?sort=popularity";
const RATED = "/products?sort=rating";
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** One category's products as a carousel, by its place in the store (`journey.rows[0]`, 1 = the first). */
const categoryCarousel = (place: number): Design =>
  lib("products-category-carousel", { lists: [place > 1 ? { offset: place - 1 } : undefined, { categoryIndex: place, limit: 4 }] });

/**
 * The services' keys (`custom.<key>`, not in the niche content kit): the price menu (a title and a note, then three groups:
 * a name, then rows of a service and its price; 3, 2 and 2 rows) and the warranty plans (a title, then four things a plan covers).
 */
const SERVICE_KEYS = [
  "service-menu-title",
  "service-menu-line",
  "service-menu-1",
  "service-menu-1-1",
  "service-menu-1-1-price",
  "service-menu-1-2",
  "service-menu-1-2-price",
  "service-menu-1-3",
  "service-menu-1-3-price",
  "service-menu-2",
  "service-menu-2-1",
  "service-menu-2-1-price",
  "service-menu-2-2",
  "service-menu-2-2-price",
  "service-menu-3",
  "service-menu-3-1",
  "service-menu-3-1-price",
  "service-menu-3-2",
  "service-menu-3-2-price",
  "service-plans-title",
  "service-plans-1",
  "service-plans-2",
  "service-plans-3",
  "service-plans-4",
] as const;

const PHOTOS = {
  tvConsole: pexels(6020432),
  tvLounge: pexels(39338464),
  tv43: pexels(10078142, 900),
  tv55: pexels(6636297, 900),
  smartKit: pexels(29292011, 900),
  smartPlug: pexels(4148576, 900),
  camera: pexels(33104381, 900),
  panCamera: pexels(28940577, 900),
  router: pexels(29711663, 900),
  speaker: pexels(4132542, 900),
  powerBank: pexels(3921705, 900),
  charger: pexels(35921904, 900),
};

const NAME = L("بيت زكي", "Beit Zaki");

/**
 * Beit Zaki's own content: what the look is built with when no edition is
 * applied (the template `zaki` has always meant). The store name and
 * description and the category list come from `DEMO`.
 */
const DEFAULT_CONTENT: LookDefaults = {
  // The header's two trade links: `nav.0` names the whole catalog in one word (its href is "/products"), `nav.1` one part of it.
  nav: [
    { label: L("الأجهزة", "Devices"), href: SHOP },
    { label: L("المنزل الذكي", "Smart home"), href: search("ذكي") },
  ],
  // The hero's first button (`cta`) goes to the contact page, so it is a booking or asking action; its second button (`cta2`) goes to the whole catalog.
  hero: {
    alt: L("شاشة على الحائط فوق طاولة خشب", "A wall-mounted TV over a wooden console"),
    eyebrow: L("شاشات وأجهزة ذكية", "TVs and smart devices"),
    title: L("شاشات ذكية وأجهزة للمنزل", "Smart TVs and home devices"),
    line: L("شاشات وأجهزة استقبال وكاميرات وأجهزة منزل ذكي بمواصفات واضحة.", "TVs, TV boxes, cameras and smart home devices with clear specs."),
    cta: L("تواصل معنا", "Contact us"),
    cta2: L("تسوق الأجهزة", "Shop devices"),
  },
  categories: { title: L("المنزل الذكي", "The smart home") },
  // A grid of four of what `journey.primary` shows (featured by default: the pack needs four featured products).
  products: {
    primary: {
      title: L("أجهزة مختارة", "Featured devices"),
      line: L("شاشات وكاميرات وأجهزة منزل ذكي.", "TVs, cameras and smart home devices."),
    },
  },
  // Optional (not in the kit; the look's own words without it): the best-sellers rail, built with the services: `line` is the small label over `title`, two or three words each.
  rows: [{ title: L("الأكثر مبيعًا", "Best sellers"), line: L("المفضلة لدى العملاء", "Customer favourites") }],
  // The footer's sign-up line.
  newsletter: { line: L("نصائح للمنزل الذكي وأحدث الأجهزة.", "Smart home tips and new devices.") },
  about: {
    line: L("شاشات وأجهزة استقبال وحوامل وأجهزة منزل ذكي.", "TVs, TV boxes, mounts and smart home devices."),
    alt: L("غرفة معيشة بها شاشة على الحائط وسماعات", "A living room with a wall-mounted TV and speakers"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أجهزة بمواصفات واضحة", "Devices with clear specs"),
    text: L("نختار الشاشات وأجهزة المنزل الذكي، ونعرض مواصفات كل جهاز وتوافقه بوضوح.", "We pick TVs and smart home devices and show each one's specs and compatibility clearly."),
    more: L("تواصل معنا لأي سؤال قبل الشراء.", "Contact us with any question before you buy."),
    // Goes to the contact page: a booking or asking action.
    cta: L("تواصل معنا", "Contact us"),
  },
  contact: {
    title: L("تواصل", "Contact"),
    line: L("اسألنا عن أي جهاز قبل الطلب.", "Ask us about any device before you order."),
    heading: L("اسأل عن تركيب أو جهاز", "Ask about installation or a device"),
  },
  faq: {
    line: L("الأجهزة والطلبات والشحن.", "Devices, orders and shipping."),
    question: L("كيف أعرف أن الجهاز يناسب شبكتي؟", "How do I know a device works with my network?"),
    answer: L("المتطلبات والتوافق مكتوبة في صفحة كل منتج، وتواصل معنا لأي سؤال.", "Requirements and compatibility are on every product page; contact us with any question."),
    // The home page's five questions, in order; the fifth is about paying.
    items: [
      {
        question: L("هل تتوفر خدمة التركيب؟", "Is installation available?"),
        answer: L(
          "تواصل معنا لمعرفة خدمات التركيب المتاحة في منطقتك.",
          "Contact us to see which installation services are available in your area.",
        ),
      },
      {
        question: L("هل الحامل مرفق مع الشاشة؟", "Does the TV come with a mount?"),
        answer: L("محتويات العلبة مكتوبة في صفحة كل منتج.", "What is in the box is listed on every product page."),
      },
      {
        question: L("كم يستغرق التوصيل؟", "How long does delivery take?"),
        answer: L(
          "تظهر تكلفة الشحن ومدته عند إتمام الطلب.",
          "Shipping cost and time are shown at checkout.",
        ),
      },
      {
        question: L("كيف أختار مقاس الشاشة؟", "How do I choose a screen size?"),
        answer: L("قِس المسافة بين مكان الجلوس والشاشة، وراجع الأبعاد في صفحة المنتج.", "Measure the distance from your seat to the screen and check the size on the product page."),
      },
      {
        question: L("ما طرق الدفع المتاحة؟", "Which payment methods are available?"),
        answer: L(
          "تظهر طرق الدفع المتاحة عند إتمام الطلب.",
          "Available payment methods are shown at checkout.",
        ),
      },
    ],
  },
  // The store's short name: its first letter is the header's logo mark.
  storeShort: L("زكي", "Zaki"),
  custom: {
    // Optional (not in the kit), with the warranty plans, all or none: the price menu of the store's services: a title, a note under it, then three groups. Prices as the store really charges them.
    "service-menu-title": L("أسعار التركيب", "Installation prices"),
    "service-menu-line": L("الأسعار استرشادية، وتواصل معنا لتأكيدها.", "Prices are a guide; contact us to confirm."),
    // Group 1: its name in one word, then three services (two to five words) with a price each.
    "service-menu-1": L("التركيب", "Mounting"),
    "service-menu-1-1": L("حتى ٥٥ بوصة", "Up to 55 inch"),
    "service-menu-1-1-price": L("٣٥٠ ج.م", "EGP 350"),
    "service-menu-1-2": L("٦٥ بوصة فأكثر", "65 inch and up"),
    "service-menu-1-2-price": L("٥٠٠ ج.م", "EGP 500"),
    "service-menu-1-3": L("إخفاء السلك في الحائط", "Cable hidden in the wall"),
    "service-menu-1-3-price": L("٢٥٠ ج.م", "EGP 250"),
    // Group 2: two services.
    "service-menu-2": L("الضبط", "Setup"),
    "service-menu-2-1": L("جهاز استقبال", "TV box"),
    "service-menu-2-1-price": L("١٥٠ ج.م", "EGP 150"),
    "service-menu-2-2": L("مكبر صوت طولي", "Sound bar"),
    "service-menu-2-2-price": L("٢٠٠ ج.م", "EGP 200"),
    // Group 3: two services.
    "service-menu-3": L("المنزل الذكي", "Smart home"),
    "service-menu-3-1": L("كاميرا مراقبة", "Security camera"),
    "service-menu-3-1-price": L("٢٠٠ ج.م", "EGP 200"),
    "service-menu-3-2": L("قابس أو مصباح ذكي", "Smart plug or bulb"),
    "service-menu-3-2-price": L("٥٠ ج.م", "EGP 50"),
    // Three warranty plans (1, 2 and 3 years; their names and prices are the design's): the title, then what a plan covers. 1 and 2 are in the 1- and 2-year plans, 3 only in the 2-year plan, 4 only in the 3-year plan.
    "service-plans-title": L("مد الضمان", "Extend your warranty"),
    "service-plans-1": L("إصلاح أو استبدال", "Repair or replace"),
    "service-plans-2": L("زيارة منزلية", "Home visit"),
    "service-plans-3": L("جهاز بديل وقت الإصلاح", "Loan box during repair"),
    "service-plans-4": L("حادثة واحدة", "One accident"),
  },
  photos: {
    // The hero's photo half: drawn square on desktop and landscape on phones, both cropped from the centre of the 16:9 photo.
    hero: { wide: PHOTOS.tvConsole },
    // The about page's photo (4:5).
    story: PHOTOS.tvLounge,
  },
};

/**
 * The look: every section from a content object (`DEFAULT_CONTENT`, or an
 * edition's). What names the trade is a slot of `c`; generic shop labels
 * (FAQ, All categories, Top rated, Questions) and the layout stay here.
 */
function look(c: LookContent, journey: LookJourney): LookParts {
  const name = c.store.name;
  const aboutName = L(`عن ${name.ar}`, `About ${name.en}`);
  const custom: LookContent["custom"] | undefined = c.custom;
  const x = (key: string) => custom![key]!;
  // Not in the niche content kit: the price menu and the warranty plans, all of their keys or none (with the best-sellers rail
  // between them). Without them, the kit's wide banner keeps the grid and the category carousel apart.
  const services = SERVICE_KEYS.every((key) => (custom?.[key] as LookContent["custom"][string] | undefined) !== undefined);
  const banner = !services && c.banner && c.photos.banner ? c.banner : undefined;
  // Optional (not in the kit): the rail's title and small label; the look's own words without them.
  const rows: LookContent["rows"] | undefined = c.rows;
  const rail = rows?.[0]?.title && rows[0].line ? rows[0] : { title: L("الأكثر مبيعًا", "Best sellers"), line: L("المفضلة لدى العملاء", "Customer favourites") };

  const header = lib("header-line", {
    text: {
      "م": initialOf(c.storeShort),
      "اسم متجرك": name,
      "المتجر": c.nav[0]!.label,
      "العروض": c.nav[1]!.label,
      "المدونة": L("الأسئلة", "FAQ"),
      "من نحن": L(aboutName.ar, "About"),
    },
    links: { "/products": [c.nav[0]!.href, c.nav[1]!.href, undefined, c.nav[0]!.href, c.nav[1]!.href], "/blog": "/faq" },
  });

  const footer = lib("footer-panel", {
    text: {
      "اسم متجرك": name,
      "اشترك ليصلك جديدنا أولًا.": c.newsletter.line,
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": copyrightLine(name),
      "العروض": L("الأعلى تقييماً", "Top rated"),
      "من نحن": aboutName,
    },
    links: { "/products": [undefined, NEW, BEST, RATED] },
  });

  const home: Design[] = [
    lib("hero-halves", {
      photo: [undefined, c.photos.hero.wide],
      text: {
        "مجموعة الموسم": c.hero.eyebrow,
        "صوت أنقى، كل يوم": c.hero.title,
        "منتجات مختارة بمواصفات واضحة لكل يوم.": c.hero.line,
        "تسوق الآن": c.hero.cta,
        "العروض": c.hero.cta2,
        "صورة الحملة": c.hero.alt,
      },
      links: { "/products": ["/contact", SHOP] },
    }),
    lib("categories-feature-list", {
      text: { "الأقسام": c.categories.title, "كل الأقسام": L("كل الأقسام", "All categories") },
    }),
    lib("products-grid", {
      text: {
        "وصل حديثًا": c.products.primary.title,
        "أحدث المنتجات في المتجر.": c.products.primary.line,
      },
      links: { "/products": primaryHref(journey.primary) },
      lists: [{ source: journey.primary, limit: 4 }],
    }),
    ...(services
      ? [
          lib("service-price-menu", {
            text: {
              "أسعار الخدمات": x("service-menu-title"),
              "الأسعار شاملة قطع الغيار الأصلية والضمان.": x("service-menu-line"),
              "الهواتف": x("service-menu-1"),
              "تغيير بطارية": x("service-menu-1-1"),
              "٦٥٠ ج.م": x("service-menu-1-1-price"),
              "تغيير شاشة": x("service-menu-1-2"),
              "٢٤٠٠ ج.م": x("service-menu-1-2-price"),
              "منفذ الشحن": x("service-menu-1-3"),
              "٤٥٠ ج.م": x("service-menu-1-3-price"),
              "الشاشات والمنزل": x("service-menu-2"),
              "تركيب حائط": x("service-menu-2-1"),
              "٣٥٠ ج.م": x("service-menu-2-1-price"),
              "ضبط جهاز الاستقبال": x("service-menu-2-2"),
              "١٥٠ ج.م": x("service-menu-2-2-price"),
              "السماعات": x("service-menu-3"),
              "تغيير وسائد الأذن": x("service-menu-3-1"),
              "١٢٠ ج.م": x("service-menu-3-1-price"),
              "تنظيف وفحص": x("service-menu-3-2"),
              "٨٠ ج.م": x("service-menu-3-2-price"),
            },
          }),
          lib("products-rail", {
            text: { "المفضلة لدى العملاء": rail.line, "الأكثر مبيعًا": rail.title },
            links: { "/products": BEST },
          }),
          lib("service-plans", {
            text: {
              "احمِ جهازك لمدة أطول": x("service-plans-title"),
              "إصلاح الأعطال": x("service-plans-1"),
              "زيارة فني منزلية": x("service-plans-2"),
              "جهاز بديل وقت الصيانة": x("service-plans-3"),
              "كسر الشاشة مرة واحدة": x("service-plans-4"),
            },
          }),
        ]
      : banner
        ? [
            lib("about-two-tone", {
              photo: [undefined, undefined, c.photos.banner],
              text: {
                "صورة البانر": banner.alt,
                "مختارات المتجر": banner.eyebrow,
                "مصنوع ليدوم طويلًا": banner.title,
                "خامات مختارة وتفاصيل متقنة تتحمّل الاستخدام اليومي.": banner.line,
                "تسوّق الآن": banner.cta,
              },
            }),
          ]
        : []),
    // Left out when neither the services nor the banner come before it: it would touch the grid.
    ...(services || banner ? [categoryCarousel(journey.rows[0] ?? 1)] : []),
    lib("faq-columns", {
      as: "faq-home",
      text: {
        "أسئلة شائعة": L("أسئلة", "Questions"),
        "كيف أعرف أن طلبي وصل إليكم؟": c.faq.items[0]!.question,
        "ستظهر لك صفحة تأكيد بعد إتمام الطلب.": c.faq.items[0]!.answer,
        "هل يمكنني تعديل طلبي أو إلغاؤه؟": c.faq.items[1]!.question,
        "تواصل معنا في أقرب وقت لنراجع طلبك.": c.faq.items[1]!.answer,
        "كم يستغرق التوصيل؟": c.faq.items[2]!.question,
        "تظهر تكلفة الشحن ومدته عند إتمام الطلب.": c.faq.items[2]!.answer,
        "إلى أين يتوفر التوصيل؟": c.faq.items[3]!.question,
        "تظهر مناطق التوصيل المتاحة عند إتمام الطلب.": c.faq.items[3]!.answer,
        "ما طرق الدفع المتاحة؟": c.faq.items[4]!.question,
        "تظهر طرق الدفع المتاحة عند إتمام الطلب.": c.faq.items[4]!.answer,
      },
    }),
  ];

  const about: Design[] = [
    pageHeader(lib, "about-header", aboutName, c.about.line),
    aboutStory(lib, {
      photo: c.photos.story,
      alt: c.about.alt,
      eyebrow: c.about.eyebrow,
      title: c.about.title,
      text: c.about.text,
      more: c.about.more,
      button: c.about.cta,
      href: "/contact",
    }),
  ];

  return {
    header,
    footer,
    pages: [
      { slug: "home", name: L("الرئيسية", "Home"), sections: home },
      { slug: "about", name: L(aboutName.ar, "About"), seo: { title: aboutName }, sections: about },
      {
        slug: "contact",
        name: L("تواصل", "Contact"),
        seo: { title: L("تواصل", "Contact") },
        sections: contactPage(lib, { title: c.contact.title, text: c.contact.line, heading: c.contact.heading }),
      },
      {
        slug: "faq",
        name: L("الأسئلة الشائعة", "FAQ"),
        seo: { title: L("الأسئلة الشائعة", "FAQ") },
        sections: faqPage(lib, { text: c.faq.line, question: c.faq.question, answer: c.faq.answer }),
      },
    ],
  };
}

const DEMO = demoStore({
  name: NAME,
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
    // Two more TVs, so the TV carousel fills its row of four (v6).
    ["smart-tv-50", "tv", "شاشة ذكية ٥٠ بوصة", "50-inch Smart TV", pexels(6020432, 900), 15400, { sold90: 16 }],
    ["smart-tv-65", "tv", "شاشة ذكية ٦٥ بوصة", "65-inch Smart TV", pexels(39338464, 900), 24900, { sold90: 14 }],
  ],
});

export const ZAKI = editionTemplate({
  // Gallery card screenshots of the home with its niche pack (owner, 2026-11-12; apps/ecommerce/public/template-previews).
  preview: templatePreview(ZAKI_KEY, "lighting-smart-home", { ar: 2508, en: 2519 }),
  key: ZAKI_KEY,
  version: 7,
  changelog: "Zaki v6: a carousel of one category (the store's 1st) on the home",
  productPage: { thumbs: "bottom", band: "paper", extras: ["product-perks"], copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  name: L("زكي", "Zaki"),
  description: L(
    "البيت الذكي والتلفزيون مع التركيب: أجهزة بنركبها، أسعار التركيب ومد الضمان. أربع صفحات جاهزة.",
    "Smart home and TV with installation: devices we install, installation prices and extended warranty. Four ready pages.",
  ),
  category: "electronics",
  style: ["minimal"],
  sortOrder: 570,
  palette: ["#f5f7f6", "#e3ebe7", "#fcd34d", "#0f766e"],
  colors: {
    primary: "#0f766e",
    secondary: "#e3ebe7",
    background: "#ffffff",
    foreground: "#13221c",
    muted: "#4d5c55",
    border: "#d3ddd8",
    accent: "#fcd34d",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Kufi Arabic" },
  radius: 14,
  lib,
  look,
  // Every slot `look` reads; an edition must hold them all.
  slots: [
    "nav.0",
    "nav.1",
    "hero.alt",
    "hero.eyebrow",
    "hero.title",
    "hero.line",
    "hero.cta",
    // The hero's second button, to the whole catalog.
    "hero.cta2",
    "categories.title",
    "products.primary.title",
    "products.primary.line",
    "newsletter.line",
    "about",
    "contact",
    "faq.line",
    "faq.question",
    "faq.answer",
    // The home page's five questions, in order; the fifth is about paying.
    "faq.items.0",
    "faq.items.1",
    "faq.items.2",
    "faq.items.3",
    "faq.items.4",
    // The store's short name: its first letter is the header's logo mark (derived from the pack's store name when it has none).
    "storeShort",
    "photos.hero.wide",
    "photos.story",
  ],
  // Not in the niche content kit, all or none: the price menu and the warranty plans (`SERVICE_KEYS`), with the best-sellers
  // rail between them (its title and small label, `rows.0`, fall back to the look's own words). Without the services, the
  // kit's wide banner (`banner` with `photos.banner`) takes their place; without both, the category carousel is left out.
  optional: [...SERVICE_KEYS.map((key) => `custom.${key}` as const), "rows.0.title", "rows.0.line", "banner", "photos.banner"],
  // Four featured products in the grid; the rail is always the best sellers. No category rows.
  journey: { primary: "featured", rows: [1] },
  defaultContent: DEFAULT_CONTENT,
  demo: DEMO,
});
