/**
 * Garagy's demo store and its own content (`garagy`, no niche pack: the car
 * care niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v5), with no ratings and no previous
 * prices (a template shows no invented figures and no offers). The tree's
 * three care kits at made-up prices are gone: a template prices nothing a
 * store does not sell. Its most ordered product already leads the list, so
 * the newest product is also one the home's best-sellers grid shows.
 * `sold90` only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-21):
 * wash foam on a mirror, a window and a door, microfiber towels, rubber mats,
 * a seat-back organiser, a mirror charm, an action camera, a dashboard mount
 * and a pressure gauge. No people, no hands, no car badges and no product
 * brands. Hero 4870737 (foam on a mirror); the about page's towels 20051443.
 * No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no result, protection or delivery promises. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  mirrorFoam: pexels(4870737, 1920),
  windowFoam: pexels(4870739, 900),
  doorFoam: pexels(4870724, 900),
  towels: pexels(20051443, 900),
  towelsWide: pexels(20051443, 1200),
  floorMat: pexels(28055130, 900),
  organizer: pexels(30563011, 900),
  turboCharm: pexels(31352892, 900),
  camera: pexels(2294894, 900),
  dashMount: pexels(7738878, 900),
  gauge: pexels(39649976, 900),
};

/** Garagy's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("منتجات عناية وإكسسوارات للسيارات", "Car care products and accessories"),
    L("صور ومواصفات لكل منتج", "Photos and specs for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("رغوة غسيل على مرآة سيارة", "Wash foam on a car mirror"),
    eyebrow: L("غسيل وعناية", "Wash and care"),
    title: L("مستلزمات العناية بالسيارة", "Car care supplies"),
    line: L("منتجات غسيل وتلميع وإكسسوارات للسيارة.", "Wash and polish products and car accessories."),
    cta: L("تسوّق الآن", "Shop now"),
    cta2: L("تواصل معنا", "Contact us"),
  },
  categories: { title: L("ما الذي تحتاجه سيارتك؟", "What does your car need?") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("المنتجات الأكثر طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  trust: [
    { title: L("صور لكل منتج", "Photos of every product"), line: L("من أكثر من زاوية في صفحته.", "From more than one side, on its page.") },
    { title: L("طريقة الاستخدام", "How to use it"), line: L("مكتوبة في صفحة كل منتج.", "On every product’s page.") },
    { title: L("الحجم والكمية", "Size and amount"), line: L("في اسم المنتج وصفحته.", "In the product’s name and on its page.") },
    { title: L("اسألنا", "Ask us"), line: L("تواصل معنا لأي سؤال عن منتج.", "Contact us with any question about a product.") },
  ],
  newsletter: {
    title: L("جديد العناية بالسيارة في بريدك", "New car care products in your inbox"),
    line: L("رسالة عن أحدث منتجات الغسيل والإكسسوارات في المتجر.", "A letter about the newest wash products and accessories in the shop."),
  },
  footer: { line: L("منتجات عناية وإكسسوارات لسيارتك.", "Care products and accessories for your car.") },
  about: {
    line: L("منتجات عناية وإكسسوارات لسيارتك.", "Care products and accessories for your car."),
    alt: L("مناشف ألياف دقيقة ملونة على عربة الغسيل", "Colourful microfiber towels on a wash trolley"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("عناية بسيارتك", "Care for your car"),
    text: L(
      "منتجات غسيل وتلميع ومناشف ألياف دقيقة وإكسسوارات لداخل السيارة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "Wash and polish products, microfiber towels and interior accessories.\nContact us with any question about our products.",
    ),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("الأكثر طلبًا", "Most ordered"),
  },
  contact: {
    title: L("اسأل عن منتج أو مقاس", "Ask about a product or a size"),
    line: L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المنتجات والطلبات والدفع.", "Products, orders and payment."),
    question: L("كيف أعرف المنتج المناسب لسيارتي؟", "How do I find the right product for my car?"),
    answer: L("راجع صور ومواصفات كل منتج، أو تواصل معنا لأي سؤال.", "Check each product’s photos and specs, or contact us with any question."),
    items: [
      { question: L("كيف أعرف المنتج المناسب لسيارتي؟", "How do I find the right product for my car?"), answer: L("راجع صور ومواصفات كل منتج، أو تواصل معنا لأي سؤال.", "Check each product’s photos and specs, or contact us with any question.") },
      { question: L("أين أجد طريقة الاستخدام؟", "Where do I find how to use a product?"), answer: L("في صفحة كل منتج.", "On every product’s page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("ما طرق الدفع؟", "How can I pay?"), answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "The payment methods are shown at checkout.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.mirrorFoam, tall: PHOTOS.mirrorFoam },
    story: PHOTOS.towelsWide,
    about: PHOTOS.towelsWide,
  },
};

const catalogue = demoStore({
  name: L("نادي جراجي", "Garagy Club"),
  description: L("منتجات عناية وإكسسوارات لسيارتك.", "Care products and accessories for your car."),
  categories: [
    // Wash first, so the category row (the 1st category) shows a full row.
    ["wash", "غسيل", "Wash", PHOTOS.windowFoam],
    ["care", "عناية", "Care", PHOTOS.towels],
    ["interior", "داخل السيارة", "Interior", PHOTOS.organizer],
    ["tech", "تكنولوجيا", "Car tech", PHOTOS.camera],
    ["mats", "دواسات", "Floor mats", PHOTOS.floorMat],
    ["charms", "معلّقات المرآة", "Mirror charms", PHOTOS.turboCharm],
    ["mounts", "حوامل", "Mounts", PHOTOS.dashMount],
    ["gauges", "عدادات", "Gauges", PHOTOS.gauge],
  ],
  products: [
    ["microfiber-towel-set", "care", "طقم مناشف ألياف دقيقة", "Microfiber Towel Set", PHOTOS.towels, 420, { isFeatured: true, sold90: 210 }],
    ["snow-foam-wash", "wash", "رغوة غسيل كثيفة", "Snow Foam Wash", PHOTOS.windowFoam, 380, { sold90: 150 }],
    ["wax-car-shampoo", "wash", "شامبو سيارات بالشمع", "Wax Car Shampoo", PHOTOS.doorFoam, 290, { sold90: 180 }],
    ["glass-foam-cleaner", "wash", "منظف زجاج رغوي", "Foaming Glass Cleaner", PHOTOS.mirrorFoam, 180, { sold90: 92 }],
    ["drying-towels-pair", "wash", "منشفتا تجفيف", "Drying Towels, Pair", PHOTOS.towels, 260, { sold90: 70 }],
    ["rubber-floor-mats", "mats", "دواسات مطاط", "Rubber Floor Mats", PHOTOS.floorMat, 950, { sold90: 96 }],
    ["seat-back-organizer", "interior", "منظم لظهر المقعد", "Seat-Back Organiser", PHOTOS.organizer, 520, { sold90: 64 }],
    ["turbo-mirror-charm", "charms", "معلّقة تيربو للمرآة", "Turbo Mirror Charm", PHOTOS.turboCharm, 180, { sold90: 72 }],
    ["dash-camera", "tech", "كاميرا للوحة القيادة", "Dash Camera", PHOTOS.camera, 2400, { isFeatured: true, sold90: 40 }],
    ["dashboard-phone-mount", "mounts", "حامل هاتف للوحة القيادة", "Dashboard Phone Mount", PHOTOS.dashMount, 450, { sold90: 130 }],
    ["tyre-pressure-gauge", "gauges", "مقياس ضغط الإطارات", "Tyre Pressure Gauge", PHOTOS.gauge, 320, { inStock: false, sold90: 30 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
