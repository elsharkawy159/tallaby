/**
 * Garage's demo store and its own content (`garage`, no niche pack: the car
 * accessories niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v7), with no ratings and no previous
 * prices (a template shows no invented figures and no offers). The tree's
 * "us or other shops" comparison, its drivers' quotes and its "fit details
 * for every product" line are gone: a template states no fitment fact and
 * quotes no buyer. Its most ordered product already leads the list, so the
 * newest product is also one the home's best-sellers grid shows. `sold90`
 * only orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-20):
 * phone mounts, seats, a steering wheel, tools, jumper cables and keys. No
 * people, no car badges and no product brands. Hero 34337558 (a workshop).
 * No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no fitment, safety, warranty or delivery promises. The theme's name never
 * appears in it (the workshop is «ورشة», the garage «مرآب»). No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  workshop: pexels(34337558, 1920),
  workshopSmall: pexels(34337558, 900),
  ventMount: pexels(13536013, 900),
  dashMount: pexels(7738878, 900),
  jumperCables: pexels(7568447, 900),
  toolWall: pexels(4480461, 900),
  spanners: pexels(4480466, 900),
  leatherSeat: pexels(10196155, 900),
  headrest: pexels(9258341, 900),
  plaidSeat: pexels(7916803, 900),
  steering: pexels(39813049, 900),
  keys: pexels(842528, 900),
  powerBank: pexels(3921704, 900),
};

/** Garage's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("حوامل وأغطية وعُدد للسيارة", "Mounts, covers and tools for your car"),
    L("مواصفات ومقاسات في صفحة كل منتج", "Specs and sizes on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("ورشة سيارات بها عُدد ورافعات", "A car workshop with tools and lifts"),
    eyebrow: L("مجموعة الشتاء", "The winter kit"),
    title: L("جهّز سيارتك للشتاء", "Get your car ready for winter"),
    line: L(
      "حوامل هاتف وأغطية مقاعد وحقائب طوارئ، بمواصفات ومقاسات واضحة.",
      "Phone mounts, seat covers and emergency kits, with clear specs and sizes.",
    ),
    cta: L("تسوّق المجموعة", "Shop the kit"),
    // The poster's sticker: top line, big word, bottom line.
    badges: [L("جهّزها", "Get it ready"), L("للشتاء", "Winter"), L("عُدد وإكسسوارات", "Tools and extras")],
  },
  categories: { title: L("ماذا تحتاج سيارتك؟", "What does your car need?") },
  products: {
    primary: { title: L("اختيارات السائقين", "Drivers’ picks"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  features: {
    eyebrow: L("قبل أن تطلب", "Before you order"),
    title: L("أربع خطوات سهلة", "Four easy steps"),
    line: L("تفاصيل كل منتج في صفحته.", "Every product’s details are on its page."),
    items: [
      { title: L("شاهد الصور", "See the photos"), line: L("صور لكل منتج من أكثر من زاوية.", "Photos of every product from more than one side."), alt: L("صور المنتج", "Product photos") },
      { title: L("اقرأ المواصفات", "Read the specs"), line: L("المقاس والخامة في صفحة المنتج.", "Size and material on the product page."), alt: L("المواصفات", "Specs") },
      { title: L("اسأل عن سيارتك", "Ask about your car"), line: L("أرسل الماركة والموديل وسنة الصنع.", "Send us the make, model and year."), alt: L("سؤال", "A question") },
      { title: L("اطلب من هاتفك", "Order from your phone"), line: L("في خطوات قليلة.", "In a few steps."), alt: L("الطلب", "Ordering") },
    ],
  },
  custom: {
    "word-1": L("حوامل الهاتف", "Phone mounts"),
    "word-2": L("أغطية المقاعد", "Seat covers"),
    "word-3": L("عُدد الطوارئ", "Emergency tools"),
    "word-4": L("الشحن", "Charging"),
  },
  newsletter: {
    title: L("الجديد لسيارتك في بريدك", "New for your car, in your inbox"),
    line: L("رسالة عن أحدث الإكسسوارات والعُدد في المتجر.", "A letter about the newest accessories and tools in the shop."),
  },
  footer: { line: L("إكسسوارات وعُدد للسيارات بمواصفات ومقاسات واضحة.", "Car accessories and tools with clear specs and sizes.") },
  about: {
    line: L("إكسسوارات وعُدد للسيارات.", "Car accessories and tools."),
    alt: L("ورشة سيارات", "A car workshop"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("إكسسوارات لسيارتك", "Accessories for your car"),
    text: L(
      "حوامل هاتف وأغطية مقاعد وعُدد طوارئ، مع مواصفات ومقاسات واضحة لكل منتج.\nتواصل معنا لأي سؤال عن مقاس أو موديل.",
      "Phone mounts, seat covers and emergency tools, with clear specs and sizes for every product.\nContact us with any question about a size or a model.",
    ),
    more: L("تواصل معنا لأي سؤال عن مقاس أو موديل.", "Contact us with any question about a size or a model."),
    cta: L("تسوّق الإكسسوارات", "Shop accessories"),
  },
  contact: {
    title: L("اسأل عن قطعة لسيارتك", "Ask about a part for your car"),
    line: L("أرسل الماركة والموديل وسنة الصنع مع سؤالك.", "Send the make, model and year with your question."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المقاسات والموديلات والطلبات.", "Sizes, models and orders."),
    question: L("كيف أعرف أن القطعة تناسب سيارتي؟", "How do I know a part suits my car?"),
    answer: L(
      "اقرأ مواصفات المنتج، أو تواصل معنا بالماركة والموديل وسنة الصنع قبل الطلب.",
      "Read the product’s specs, or contact us with the make, model and year before you order.",
    ),
    items: [
      {
        question: L("كيف أعرف أن القطعة تناسب سيارتي؟", "How do I know a part suits my car?"),
        answer: L("اقرأ مواصفات المنتج، أو تواصل معنا بالماركة والموديل وسنة الصنع قبل الطلب.", "Read the product’s specs, or contact us with the make, model and year before you order."),
      },
      { question: L("أين أجد مقاس المنتج؟", "Where do I find a product’s size?"), answer: L("المقاس مكتوب في صفحة كل منتج.", "Every product page lists its size.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.workshop, tall: PHOTOS.workshop },
    story: PHOTOS.workshopSmall,
  },
};

const catalogue = demoStore({
  name: L("تورك أوتو", "Torque Auto"),
  description: L("إكسسوارات وعُدد للسيارات بمواصفات ومقاسات واضحة.", "Car accessories and tools with clear specs and sizes."),
  categories: [
    // Tools first, so the category carousel (the 1st category) shows a full row.
    ["tools", "عُدد وطوارئ", "Tools & emergency", PHOTOS.spanners],
    ["mounts", "حوامل الهاتف", "Phone mounts", PHOTOS.dashMount],
    ["interior", "المقصورة الداخلية", "Interior", PHOTOS.leatherSeat],
    ["extras", "إضافات", "Extras", PHOTOS.keys],
    ["seats", "أغطية المقاعد", "Seat covers", PHOTOS.plaidSeat],
    ["steering", "عجلة القيادة", "Steering", PHOTOS.steering],
    ["garage", "تجهيز المرآب", "Workshop setup", PHOTOS.toolWall],
    ["power", "شحن", "Charging", PHOTOS.powerBank],
  ],
  products: [
    ["magnetic-vent-mount", "mounts", "حامل مغناطيسي لفتحة التكييف", "Magnetic Vent Mount", PHOTOS.ventMount, 290, { isFeatured: true, sold90: 410 }],
    ["dash-phone-mount", "mounts", "حامل للوحة القيادة بشاحن", "Dash Mount with Charger", PHOTOS.dashMount, 650, { sold90: 180 }],
    ["leather-seat-covers", "seats", "أغطية مقاعد جلدية", "Leather Seat Covers", PHOTOS.leatherSeat, 3200, { isFeatured: true, sold90: 96 }],
    ["neck-headrest-pillow", "interior", "وسادة لمسند الرأس", "Headrest Pillow", PHOTOS.headrest, 380, { sold90: 150 }],
    ["plaid-seat-blanket", "seats", "غطاء مقاعد بنقشة مربعات", "Plaid Seat Blanket", PHOTOS.plaidSeat, 540, { sold90: 60 }],
    ["steering-wheel-cover", "steering", "غطاء عجلة القيادة", "Steering Wheel Cover", PHOTOS.steering, 320, { sold90: 220 }],
    ["emergency-kit", "tools", "حقيبة طوارئ للسيارة", "Car Emergency Kit", PHOTOS.jumperCables, 890, { sold90: 132 }],
    ["spanner-set", "tools", "طقم مفاتيح ١٢ قطعة", "12-Piece Spanner Set", PHOTOS.spanners, 750, { sold90: 74 }],
    ["pegboard-tool-set", "tools", "طقم عُدد بلوحة تعليق", "Tool Set with Pegboard", PHOTOS.toolWall, 1650, { sold90: 22 }],
    ["workshop-starter-set", "tools", "طقم عُدد للورشة", "Workshop Starter Set", PHOTOS.workshopSmall, 2900, { sold90: 15 }],
    ["garage-tool-board", "garage", "لوحة تعليق عُدد للمرآب", "Workshop Tool Board", PHOTOS.toolWall, 2400, { inStock: false, sold90: 18 }],
    ["key-holder-set", "extras", "حلقة مفاتيح وغطاء للمفتاح", "Key Ring & Fob Case", PHOTOS.keys, 180, { sold90: 260 }],
    ["car-power-bank", "power", "بطارية شحن متنقلة للسيارة", "Car Power Bank", PHOTOS.powerBank, 790, { sold90: 88 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
