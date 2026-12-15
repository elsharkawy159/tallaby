/**
 * Kahraba's demo store and its own content (`kahraba`, no niche pack: the EV
 * charging niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v6), with no ratings and no previous
 * prices (a template shows no invented figures and no offers), and the most
 * ordered product first, so the newest product is also one the home's
 * best-sellers grid shows. As in the tree, few products are for electric cars
 * (chargers and cables); the rest are ordinary car accessories. The tree's
 * installation service (a survey, a quote, booking times), its warranty
 * extension and its "Type 2 fits most cars" answer are gone: they were
 * services and fitment facts no store can keep as written. `sold90` only
 * orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-21):
 * charging ports with the cable plugged in, a charger holster, rubber mats,
 * an action camera, a vent mount and a power bank. No people, no hands, no
 * car badges and no charger brands. Hero 3846205 (a white car on charge); the
 * about page's yellow car 32472668. No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no fitment, safety, warranty or installation promises. The Arabic for
 * electric («كهربائية») holds the theme's name without its fatha («كَهربا»),
 * so the Liquid checks still find no theme name in the copy. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  whitePort: pexels(3846205, 1920),
  whitePortSmall: pexels(3846205, 900),
  yellowPort: pexels(32472668, 900),
  yellowPortWide: pexels(32472668, 1200),
  vanPort: pexels(18555543, 900),
  greyPort: pexels(9799743, 900),
  holster: pexels(9799738, 900),
  floorMat: pexels(28055130, 900),
  camera: pexels(2294894, 900),
  ventMount: pexels(13536013, 900),
  powerBank: pexels(3921704, 900),
};

/** Kahraba's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شواحن وكابلات للسيارات الكهربائية", "Chargers and cables for electric cars"),
    L("المواصفات في صفحة كل منتج", "Specs on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("كابل شحن موصول بسيارة كهربائية بيضاء", "A charging cable plugged into a white electric car"),
    eyebrow: L("شواحن المنزل", "Home chargers"),
    title: L("الشحن يبدأ من المنزل", "Charging starts at home"),
    line: L("شواحن حائط وكابلات وإكسسوارات للسيارات الكهربائية.", "Wall chargers, cables and accessories for electric cars."),
    cta: L("تسوّق الشواحن", "Shop chargers"),
  },
  categories: { title: L("شواحن وإكسسوارات لسيارتك", "Chargers and accessories for your car") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  features: {
    eyebrow: L("قبل أن تطلب", "Before you order"),
    title: L("خطّط لشاحن المنزل", "Plan your home charger"),
    line: L("أربع خطوات سهلة.", "Four easy steps."),
    items: [
      { title: L("اعرف مدخل الشحن", "Know your charging port"), line: L("نوعه مكتوب في دليل سيارتك.", "Its type is in your car’s manual."), alt: L("مدخل الشحن", "The charging port") },
      { title: L("قِس المسافة", "Measure the distance"), line: L("من الحائط إلى مدخل الشحن، لتختار طول الكابل.", "From the wall to the port, to pick the cable length."), alt: L("طول الكابل", "Cable length") },
      { title: L("اسأل كهربائيًا", "Ask an electrician"), line: L("ليراجع التمديدات قبل تركيب شاحن الحائط.", "To check the wiring before you fit a wall charger."), alt: L("التمديدات", "The wiring") },
      { title: L("قارن المواصفات", "Compare the specs"), line: L("في صفحة كل شاحن وكابل.", "On every charger’s and cable’s page."), alt: L("المواصفات", "Specs") },
    ],
  },
  newsletter: {
    title: L("الجديد في بريدك", "New arrivals in your inbox"),
    line: L("رسالة عن أحدث الشواحن والإكسسوارات في المتجر.", "A letter about the newest chargers and accessories in the shop."),
  },
  footer: { line: L("شواحن منزلية وإكسسوارات للسيارات الكهربائية.", "Home chargers and accessories for electric cars.") },
  about: {
    line: L("شواحن منزلية وإكسسوارات للسيارات الكهربائية.", "Home chargers and accessories for electric cars."),
    alt: L("سيارة صفراء موصولة بكابل شحن", "A yellow car plugged into a charging cable"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("شواحن وإكسسوارات مختارة", "Chosen chargers and accessories"),
    text: L(
      "شواحن حائط ومتنقلة وكابلات وإكسسوارات، بمواصفات واضحة لكل منتج.\nتواصل معنا لأي سؤال عن الشاحن المناسب لسيارتك.",
      "Wall and portable chargers, cables and accessories, with clear specs for every product.\nContact us with any question about the right charger for your car.",
    ),
    more: L("تواصل معنا لأي سؤال عن الشاحن المناسب لسيارتك.", "Contact us with any question about the right charger for your car."),
    cta: L("تسوّق الشواحن", "Shop chargers"),
  },
  contact: {
    title: L("أرسل طراز سيارتك وسؤالك", "Send your car model and your question"),
    line: L("تواصل معنا لأي سؤال عن الشواحن أو طلبك.", "Contact us with any question about chargers or your order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("الشواحن والكابلات والطلبات.", "Chargers, cables and orders."),
    question: L("هل يناسب الشاحن سيارتي؟", "Will the charger suit my car?"),
    answer: L("قارن مدخل الشحن في سيارتك بمواصفات المنتج، أو تواصل معنا.", "Compare your car’s charging port with the product’s specs, or contact us."),
    items: [
      { question: L("هل يناسب الشاحن سيارتي؟", "Will the charger suit my car?"), answer: L("قارن مدخل الشحن في سيارتك بمواصفات المنتج، أو تواصل معنا.", "Compare your car’s charging port with the product’s specs, or contact us.") },
      { question: L("ماذا يوجد في العلبة؟", "What comes in the box?"), answer: L("محتويات العلبة مكتوبة في صفحة كل منتج.", "Every product page lists what comes in the box.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع الشاحن؟", "Can I return the charger?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.whitePort, tall: PHOTOS.whitePort },
    story: PHOTOS.yellowPortWide,
    about: PHOTOS.yellowPortWide,
  },
};

const catalogue = demoStore({
  name: L("كهربا EV", "Kahraba EV"),
  description: L("شواحن منزلية وإكسسوارات للسيارات الكهربائية.", "Home chargers and accessories for electric cars."),
  categories: [
    ["charging", "الشحن", "Charging", PHOTOS.vanPort],
    ["cabin", "الصالون", "Cabin", PHOTOS.floorMat],
    ["tech", "تكنولوجيا", "Car tech", PHOTOS.camera],
    ["home", "شواحن المنزل", "Home chargers", PHOTOS.greyPort],
    ["on-the-go", "شحن في الطريق", "On-the-go charging", PHOTOS.yellowPort],
  ],
  products: [
    // The most ordered product first: the newest is also a best seller (see the header).
    ["vent-phone-mount", "cabin", "حامل هاتف لفتحة التكييف", "Vent Phone Mount", PHOTOS.ventMount, 480, { isFeatured: true, sold90: 160 }],
    ["smart-home-charger-7kw", "home", "شاحن المنزل الذكي ٧ كيلووات", "Smart Home Charger 7 kW", PHOTOS.greyPort, 28500, { isFeatured: true, sold90: 40 }],
    ["type-2-cable-5m", "charging", "كابل شحن Type 2، ٥ متر", "Type 2 Charging Cable, 5 m", PHOTOS.vanPort, 6900, { sold90: 72 }],
    ["portable-charger", "on-the-go", "شاحن متنقل للسفر", "Portable Travel Charger", PHOTOS.yellowPort, 14500, { sold90: 31 }],
    ["wall-cable-holster", "charging", "حامل كابل حائط", "Wall Cable Holster", PHOTOS.holster, 1200, { sold90: 58 }],
    ["charging-port-cover", "charging", "غطاء مدخل الشحن", "Charging Port Cover", PHOTOS.whitePortSmall, 350, { sold90: 44 }],
    // A fourth charging product, so the charging row fills four.
    ["type-2-cable-10m", "charging", "كابل شحن Type 2، ١٠ متر", "Type 2 Charging Cable, 10 m", PHOTOS.yellowPort, 9400, { sold90: 24 }],
    ["rubber-floor-mats", "cabin", "دواسات مطاطية", "Rubber Floor Mats", PHOTOS.floorMat, 950, { sold90: 120 }],
    ["dash-camera", "tech", "كاميرا لوحة القيادة", "Dash Camera", PHOTOS.camera, 2400, { sold90: 66 }],
    ["car-power-bank", "tech", "بطارية متنقلة للسيارة", "Car Power Bank", PHOTOS.powerBank, 790, { inStock: false, sold90: 38 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
