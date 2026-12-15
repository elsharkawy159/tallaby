/**
 * Zarea's demo store and own content (Zarea Plants, an indoor plant and pot
 * shop). Zarea is native to its niche (plants and garden has no pack yet), so
 * its copy lives here, in kit slots, and a future plants pack replaces it
 * through the binds. Copy kept from the tree template where it was true for
 * any plant shop; its 30-day guarantee, its "we help you care for it" offer,
 * the customers' handles and reviews are gone (a template promises no service
 * and shows no invented quotes), and so are the ratings (no invented figures).
 *
 * Photos: Pexels, checked by eye with the tree template (2026-10-21):
 * houseplants, cacti, succulents, terracotta pots, dried stems and plant
 * corners. No people, no hands, no logos. No new photo was added.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  monsteraCorner: pexels(18263840),
  plantStools: pexels(4484184, 900),
  cactusShelf: pexels(7623077, 900),
  terracottaBig: pexels(17962521, 900),
  ferns: pexels(35920773),
  monstera: pexels(27022471, 900),
  philodendron: pexels(9116727, 900),
  pothos: pexels(12643650, 900),
  windowMonstera: pexels(12210458, 900),
  succulentShelf: pexels(36058908, 900),
  zz: pexels(5173850, 900),
  cactus: pexels(1058963, 900),
  succulent: pexels(5579163, 900),
  potStack: pexels(9412408, 900),
  driedStems: pexels(9130691, 900),
  brickCorner: pexels(20432880, 900),
  windowLedge: pexels(9710609, 900),
  balcony: pexels(31090396, 900),
  palmCorner: pexels(8366802, 900),
  cafeMonstera: pexels(34673919, 900),
};

const STORE = demoStore({
  name: L("زرعة بلانتس", "Zarea Plants"),
  description: L("نباتات داخلية سهلة العناية وأصص.", "Easy-care indoor plants and pots."),
  categories: [
    ["indoor", "داخلي", "Indoor", PHOTOS.plantStools],
    ["easy", "سهلة العناية", "Easy care", PHOTOS.cactusShelf],
    ["pots", "أصص", "Pots", PHOTOS.terracottaBig],
    ["cacti", "صبار وعصاريات", "Cacti & succulents", PHOTOS.cactus],
    ["climbers", "نباتات متسلقة", "Climbers", PHOTOS.pothos],
    ["dried", "نباتات مجففة", "Dried stems", PHOTOS.driedStems],
  ],
  // Newest first. Indoor holds three, so the category carousel (the 1st category) shows a full row of three.
  products: [
    ["monstera-deliciosa", "indoor", "مونستيرا", "Monstera Deliciosa", PHOTOS.monstera, 650, { isFeatured: true, sold90: 140 }],
    ["philodendron-pair", "indoor", "زوج فيلوديندرون", "Philodendron Pair", PHOTOS.philodendron, 780, { sold90: 88 }],
    ["golden-pothos", "climbers", "بوتس ذهبي", "Golden Pothos", PHOTOS.pothos, 420, { sold90: 96 }],
    ["small-monstera", "indoor", "مونستيرا صغيرة", "Small Monstera", PHOTOS.windowMonstera, 380, { sold90: 54 }],
    ["shelf-starter-trio", "easy", "٣ نباتات عصارية للرف", "Shelf Starter Trio", PHOTOS.succulentShelf, 520, { isFeatured: true, sold90: 160 }],
    ["zz-plant", "easy", "زاميا", "ZZ Plant", PHOTOS.zz, 450, { sold90: 72 }],
    ["desert-cactus", "cacti", "صبار في أصيص سيراميك", "Desert Cactus", PHOTOS.cactus, 320, { sold90: 61 }],
    ["mini-succulent", "cacti", "عصارية صغيرة", "Mini Succulent", PHOTOS.succulent, 180, { sold90: 120 }],
    ["dried-stems", "dried", "فروع مجففة", "Dried Stems", PHOTOS.driedStems, 290, { sold90: 20 }],
    ["terracotta-pot-set", "pots", "طقم أصص فخار", "Terracotta Pot Set", PHOTOS.potStack, 380, { compareAtPrice: 450, sold90: 52 }],
    ["large-clay-pot", "pots", "أصيص فخار كبير", "Large Clay Pot", PHOTOS.terracottaBig, 520, { inStock: false, sold90: 18 }],
  ],
});

/** No ratings: a template shows no invented figures (`demoStore` gives every product one). */
export const DEMO = { ...STORE, products: STORE.products.map((product) => ({ ...product, rating: null })) };

const NO_SPAM = L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time.");

const CARE_FAQ = {
  question: L("كم مرة أسقي النبتة؟", "How often should I water?"),
  answer: L("عندما تجف أول ٢ سم من التربة، وطريقة العناية مكتوبة في صفحة كل نبتة.", "When the top 2 cm of soil are dry; care notes are on each plant's page."),
};

/** Zarea Plants' copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("نباتات داخلية وأصص فخار", "Indoor plants and clay pots"),
    L("طريقة العناية مكتوبة لكل نبتة", "Care notes for every plant"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("مونستيرا على كرسي خشبي في ركن مضيء", "A Monstera on a wooden stool in a bright corner"),
    eyebrow: L("وصل حديثًا", "New in"),
    title: L("نباتات داخلية وأصص", "Indoor plants and pots"),
    line: L("نباتات داخلية سهلة العناية وأصص فخار.", "Easy-care indoor plants and clay pots."),
    cta: L("تسوّق النباتات", "Shop plants"),
    badges: [L("داخلية", "Indoor"), L("نباتات سهلة العناية", "Easy-care plants")],
  },
  categories: {
    title: L("نبتتك القادمة", "Your next plant"),
    line: L("نباتات داخلية وصبار وعصاريات وأصص.", "Indoor plants, cacti, succulents and pots."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث النباتات والأصص في المتجر.", "The newest plants and pots in the store."),
    },
  },
  story: {
    alt: L("سرخس في أصص فخار", "Ferns in terracotta pots"),
    eyebrow: L("نباتاتنا", "Our plants"),
    title: L("نباتات تناسب المساحات الداخلية", "Plants for indoor spaces"),
    text: L(
      "نختار نباتات تتحمل الحرارة والتكييف والضوء القليل، ونكتب طريقة العناية بكل نبتة.",
      "We choose plants that handle heat, air conditioning and low light, and list how to care for each one.",
    ),
    cta: L("تسوّق النباتات", "Shop plants"),
  },
  // Care in four steps: true for any indoor plant.
  features: {
    eyebrow: L("العناية", "Care"),
    title: L("العناية في ٤ خطوات", "Care in four steps"),
    items: [
      { title: L("الضوء", "Light"), line: L("بجانب نافذة، بعيدًا عن الشمس المباشرة.", "Near a window, not in direct sun.") },
      { title: L("الماء", "Water"), line: L("عندما تجف أول ٢ سم من التربة.", "When the top 2 cm of soil are dry.") },
      { title: L("السماد", "Feed"), line: L("مرة في الشهر صيفًا، ودون سماد شتاءً.", "Once a month in summer, none in winter.") },
      { title: L("إذا ذبلت", "If it struggles"), line: L("راجع الضوء والري أولًا، ثم اسألنا.", "Check the light and watering first, then ask us.") },
    ],
  },
  banner: { alt: L("نخلة صغيرة في ركن مضيء", "A small palm in a bright corner") },
  lookbook: { line: L("نباتات في أركان مختلفة", "Plants in different corners") },
  trust: [
    { title: L("طريقة العناية", "Care notes"), line: L("مكتوبة في صفحة كل نبتة", "On every plant's page") },
    { title: L("أصص فخار", "Clay pots"), line: L("بأحجام مختلفة لكل نبتة", "In sizes for every plant") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease") },
  newsletter: {
    title: L("نصائح العناية ونباتات جديدة", "Care tips and new plants"),
    line: L("رسالة قصيرة عن النباتات الجديدة وطرق العناية بها.", "A short letter about new plants and how to care for them."),
    note: NO_SPAM,
  },
  footer: { line: L("نباتات داخلية سهلة العناية وأصص.", "Easy-care indoor plants and pots.") },
  about: {
    line: L("نباتات داخلية وأصص وأدوات عناية.", "Indoor plants, pots and care tools."),
    alt: L("سرخس في أصص فخار", "Ferns in terracotta pots"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("نباتات تناسب المساحات الداخلية", "Plants for indoor spaces"),
    text: L(
      "نختار نباتات تتحمل الحرارة والتكييف والضوء القليل، ونكتب طريقة العناية بكل نبتة.",
      "We choose plants that handle heat, air conditioning and low light, and list how to care for each one.",
    ),
    more: L("تواصل معنا لأي سؤال عن العناية بنبتتك.", "Contact us with any question about caring for your plant."),
    cta: L("تسوّق النباتات", "Shop plants"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن نبتة أو أصيص.", "Contact us with any question about a plant or a pot."),
    heading: L("اسأل عن نبتتك", "Ask about your plant"),
  },
  faq: {
    line: L("العناية والضوء والري.", "Care, light and watering."),
    ...CARE_FAQ,
    items: [
      CARE_FAQ,
      {
        question: L("أي نبتة تناسب الضوء القليل؟", "Which plant suits low light?"),
        answer: L("الزاميا والبوتس تتحمل الضوء القليل، وكمية الضوء المناسبة مكتوبة في صفحة كل نبتة.", "The ZZ plant and pothos handle low light; each plant's page says how much light it needs."),
      },
      {
        question: L("هل الأصيص مع النبتة؟", "Does the plant come with a pot?"),
        answer: L("صفحة كل نبتة تذكر إن كان معها أصيص ومقاسه.", "Each plant's page says whether it comes with a pot, and its size."),
      },
      {
        question: L("كيف يتم التوصيل؟", "How does delivery work?"),
        answer: L("تظهر طرق التوصيل وتكلفته عند إتمام الطلب حسب عنوانك.", "Delivery options and their cost are shown at checkout for your address."),
      },
      {
        question: L("هل يمكنني استبدال المنتج؟", "Can I exchange a product?"),
        answer: L("الاستبدال والاسترجاع حسب سياسة المتجر المذكورة في صفحة السياسات.", "Exchanges and returns follow the store's policy, shown on its policy page."),
      },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.monsteraCorner },
    story: PHOTOS.ferns,
    banner: PHOTOS.palmCorner,
    lookbook: [PHOTOS.brickCorner, PHOTOS.windowLedge, PHOTOS.balcony, PHOTOS.cafeMonstera],
  },
};
