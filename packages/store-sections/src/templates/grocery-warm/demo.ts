/**
 * Gheit's demo store and its own content (`grocery-warm`, no niche pack: the
 * pet food niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v3), with two changes: no ratings
 * and no previous prices (a template shows no invented figures and no
 * offers), and the most ordered product leads the list, so the newest
 * product is also one the home's best-sellers grid shows. `sold90` only
 * orders the best sellers; it is never shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-28):
 * food on dark wood and stone, no people or hands, no labels or brands, none
 * used twice. Hero 38928225 (olive grove); the story's bread shelves
 * 35993723; the about page's honey jars 35042437; the newsletter's fruit tree
 * 28039613. No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the products, no delivery, freshness or health promises.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  hero: pexels(38928225, 1920),
  breadShelves: pexels(35993723, 1200),
  honeyTable: pexels(35042437, 1200),
  fruitTree: pexels(28039613, 1200),
  catFruits: pexels(3084068, 1200),
  catVegetables: pexels(34973888, 1200),
  catBakery: pexels(27304312, 1200),
  catPantry: pexels(37978583, 1200),
  catDairy: pexels(8287394, 1200),
  catCoffee: pexels(30497987, 1200),
};

/** Gheit's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خضار وفاكهة ومخبوزات وعسل", "Produce, bakes and honey"),
    L("أوزان وتفاصيل واضحة لكل منتج", "Clear weights and details for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("بستان زيتون في ضوء العصر", "An old olive grove in the afternoon light"),
    eyebrow: L("من المزرعة", "From the farm"),
    title: L("خضار وفاكهة ومؤن طبيعية", "Fresh produce and pantry goods"),
    line: L("خضار وفاكهة موسمية، وخبز بلدي وعسل وجبن ومؤن.", "Seasonal fruit and vegetables, country bread, honey, cheese and pantry goods."),
    cta: L("تسوّق الحصاد", "Shop the harvest"),
  },
  categories: { title: L("خضار وفاكهة ومخبوزات ومؤن", "Produce, bakes and pantry") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Best sellers"), line: L("المفضّل عند عملائنا.", "Our customers’ favourites.") },
  },
  story: {
    alt: L("رفوف خشبية عليها أرغفة خبز طازج", "Wooden shelves stacked with freshly baked loaves"),
    eyebrow: L("من داخل المتجر", "Inside the shop"),
    title: L("خبز وخضار ومؤن مختارة", "Chosen bread, produce and pantry goods"),
    text: L(
      "خضار وفاكهة موسمية، وخبز ومخبوزات، وعسل وجبن ومؤن، مع الوزن والتفاصيل لكل منتج.",
      "Seasonal produce, bread and bakes, honey, cheese and pantry goods, with the weight and details for every product.",
    ),
    cta: L("اقرأ حكايتنا", "Read our story"),
  },
  trust: [
    { title: L("الوزن في كل منتج", "The weight on every product"), line: L("مكتوب في اسم المنتج وصفحته.", "In its name and on its page.") },
    { title: L("حسب الموسم", "By the season"), line: L("خضار وفاكهة الموسم في قسمها.", "The season’s produce in its own aisle.") },
    { title: L("صور واضحة", "Clear photos"), line: L("صورة لكل منتج كما هو.", "A photo of every product as it is.") },
    { title: L("اسألنا", "Ask us"), line: L("تواصل معنا لأي سؤال عن منتج.", "Contact us with any question about a product.") },
  ],
  banner: {
    alt: L("شجرة فاكهة في حقل مشمس", "A fruit tree in a sunny field"),
    eyebrow: L("النشرة البريدية", "Our newsletter"),
    title: L("منتجات الموسم", "The season’s produce"),
    line: L("أخبار منتجات الموسم الجديدة.", "News of the new season’s products."),
    cta: L("تسوّق الحصاد", "Shop the harvest"),
  },
  newsletter: {
    eyebrow: L("النشرة البريدية", "Our newsletter"),
    title: L("اعرف منتجات الموسم أولًا", "Hear about seasonal produce first"),
    line: L("أخبار منتجات الموسم الجديدة ووصفات بسيطة.", "News of new seasonal products and simple recipes."),
    note: L("بدون رسائل مزعجة، ويمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
  },
  footer: { line: L("خضار وفاكهة موسمية، وخبز وعسل وجبن ومؤن.", "Seasonal produce, bread, honey, cheese and pantry goods.") },
  about: {
    line: L("خضار وفاكهة وخبز وعسل ومؤن طبيعية.", "Produce, bread, honey and natural pantry goods."),
    alt: L("أوعية عسل بالمكسرات وأقراص شمع العسل", "Jars of honey with nuts and honeycomb"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("منتجات موسمية مختارة", "Chosen seasonal products"),
    text: L(
      "خضار وفاكهة حسب الموسم، وخبز ومخبوزات، وعسل وجبن ومؤن، بأوزان وتفاصيل واضحة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "Seasonal produce, bread and bakes, honey, cheese and pantry goods, with clear weights and details.\nContact us with any question about our products.",
    ),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("تسوّق المفضّل", "Shop favourites"),
  },
  contact: {
    title: L("اسألنا عن أي منتج", "Ask us about any product"),
    line: L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المنتجات والأوزان والطلبات.", "Products, weights and orders."),
    question: L("كيف أحفظ الخضار والفاكهة؟", "How should I store fruit and vegetables?"),
    answer: L(
      "احفظ الخضار الورقية في الثلاجة، واترك الفاكهة غير الناضجة في مكان جاف حتى تنضج.",
      "Keep leafy greens in the fridge and leave unripe fruit somewhere dry until it ripens.",
    ),
    items: [
      {
        question: L("كيف أحفظ الخضار والفاكهة؟", "How should I store fruit and vegetables?"),
        answer: L(
          "احفظ الخضار الورقية في الثلاجة، واترك الفاكهة غير الناضجة في مكان جاف حتى تنضج.",
          "Keep leafy greens in the fridge and leave unripe fruit somewhere dry until it ripens.",
        ),
      },
      { question: L("أين أجد وزن المنتج؟", "Where do I find a product’s weight?"), answer: L("الوزن مكتوب في اسم المنتج وفي صفحته.", "The weight is in the product’s name and on its page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.hero, tall: PHOTOS.hero },
    story: PHOTOS.breadShelves,
    about: PHOTOS.honeyTable,
    banner: PHOTOS.fruitTree,
  },
};

const catalogue = demoStore({
  name: L("غيط", "Gheit"),
  description: L("خضار وفاكهة وخبز وعسل ومؤن طبيعية.", "Produce, bread, honey and natural pantry goods."),
  categories: [
    ["fruits", "فواكه", "Fruits", PHOTOS.catFruits],
    ["vegetables", "خضار", "Vegetables", PHOTOS.catVegetables],
    ["bakery", "مخبوزات", "Bakery", PHOTOS.catBakery],
    ["pantry", "المؤن والمكسرات", "Pantry, nuts & honey", PHOTOS.catPantry],
    ["dairy-cheese", "ألبان وجبن", "Dairy & cheese", PHOTOS.catDairy],
    ["coffee-tea", "قهوة وشاي", "Coffee & tea", PHOTOS.catCoffee],
  ],
  products: [
    // The most ordered product first: the newest is also a best seller (see the header).
    ["heirloom-tomatoes", "vegetables", "طماطم بلدي، ١ كجم", "Heirloom Tomatoes, 1 kg", P(29081091), 30, { isFeatured: true, sold90: 264 }],
    // Fruits
    ["farm-figs", "fruits", "تين فيومي، ١ كجم", "Fayoum Figs, 1 kg", P(9725821), 90, { isFeatured: true, sold90: 136 }],
    ["peaches", "fruits", "خوخ بلدي، ١ كجم", "Local Peaches, 1 kg", P(9265739), 55, { sold90: 98 }],
    ["pomegranates", "fruits", "رمان، ١ كجم", "Pomegranates, 1 kg", P(12148143), 45, { sold90: 112 }],
    ["plums", "fruits", "برقوق أحمر، ١ كجم", "Red Plums, 1 kg", P(7974816), 60, { sold90: 64 }],
    ["raspberries", "fruits", "توت أحمر، علبة ١٢٥ جم", "Raspberries, 125 g", P(1046350), 120, { sold90: 41 }],
    ["baladi-lemons", "fruits", "ليمون بلدي، ٥٠٠ جم", "Baladi Lemons, 500 g", P(6249228), 25, { sold90: 187 }],
    ["pears", "fruits", "كمثرى، ١ كجم", "Pears, 1 kg", P(12336371), 70, { sold90: 52 }],
    ["kiwi", "fruits", "كيوي، ٥٠٠ جم", "Kiwi, 500 g", P(7255620), 65, { sold90: 38, inStock: false }],
    // Vegetables
    ["zucchini", "vegetables", "كوسة، ١ كجم", "Zucchini, 1 kg", P(20180750), 25, { sold90: 171 }],
    ["eggplants", "vegetables", "باذنجان عروس، ١ كجم", "Baby Eggplants, 1 kg", P(16732700), 22, { sold90: 133 }],
    ["cauliflower", "vegetables", "قرنبيط، حبة", "Cauliflower, 1 head", P(7342178), 30, { sold90: 76 }],
    ["lettuce", "vegetables", "خس بلدي، ٢ حبة", "Baladi Lettuce, 2 heads", P(28524414), 15, { sold90: 118 }],
    ["radishes", "vegetables", "فجل، ربطة", "Radishes, 1 bunch", P(191043), 10, { sold90: 89 }],
    ["sweet-potatoes", "vegetables", "بطاطا، ١ كجم", "Sweet Potatoes, 1 kg", P(7456548), 25, { sold90: 102 }],
    ["baladi-carrots", "vegetables", "جزر بلدي بالعرش، ١ كجم", "Baladi Carrots with Tops, 1 kg", P(1306559), 18, { sold90: 94 }],
    // Bakery
    ["sourdough-loaf", "bakery", "خبز العجين المخمّر، رغيف كبير", "Sourdough Loaf", P(11842163), 85, { isFeatured: true, sold90: 158 }],
    ["artisan-baguettes", "bakery", "باجيت فرن طين، ٢ قطعة", "Clay-Oven Baguettes, 2 pcs", P(30926138), 45, { sold90: 121 }],
    ["butter-cookies", "bakery", "بسكويت زبدة، ٥٠٠ جم", "Butter Cookies, 500 g", P(797761), 140, { sold90: 97 }],
    ["baklava", "bakery", "بقلاوة بالفستق، ٥٠٠ جم", "Pistachio Baklava, 500 g", P(5323489), 320, { sold90: 84 }],
    ["focaccia", "bakery", "فوكاتشيا بالزعتر وزيت الزيتون", "Thyme & Olive Oil Focaccia", P(30666814), 75, { sold90: 57 }],
    ["sesame-bagels", "bakery", "بيغل بالسمسم، ٤ قطع", "Sesame Bagels, 4 pcs", P(11599632), 70, { sold90: 43 }],
    ["rye-loaf", "bakery", "خبز شعير، رغيف", "Rye Loaf", P(2661996), 80, { sold90: 49 }],
    ["croissants", "bakery", "كرواسون بالكريمة، ٤ قطع", "Cream Croissants, 4 pcs", P(10641331), 110, { sold90: 76 }],
    // Pantry, nuts & honey
    ["siwa-dates", "pantry", "بلح سيوي، ١ كجم", "Siwa Dates, 1 kg", P(15913423), 150, { sold90: 143 }],
    ["walnuts", "pantry", "عين الجمل بقشره، ٥٠٠ جم", "Walnuts in Shell, 500 g", P(14655679), 180, { sold90: 61 }],
    ["almonds", "pantry", "لوز محمص، ٢٥٠ جم", "Roasted Almonds, 250 g", P(6802627), 175, { sold90: 79 }],
    ["pistachios", "pantry", "فستق بقشره، ٢٥٠ جم", "Pistachios in Shell, 250 g", P(6086412), 240, { sold90: 88 }],
    ["wild-honey", "pantry", "عسل نحل جبلي، ٥٠٠ جم", "Wild Mountain Honey, 500 g", P(13246534), 280, { isFeatured: true, sold90: 126 }],
    ["honeycomb", "pantry", "شمع عسل، ٣٥٠ جم", "Honeycomb, 350 g", P(4921856), 320, { sold90: 54 }],
    ["strawberry-jam", "pantry", "مربى فراولة بيتي، ٣٥٠ جم", "Homemade Strawberry Jam, 350 g", P(26727863), 90, { sold90: 67 }],
    ["green-olives", "pantry", "زيتون أخضر مخلل، ٥٠٠ جم", "Pickled Green Olives, 500 g", P(12474258), 70, { sold90: 92 }],
    // Dairy & cheese
    ["farm-eggs", "dairy-cheese", "بيض بلدي، ١٥ بيضة", "Free-Range Eggs, 15 pcs", P(4184073), 110, { sold90: 214 }],
    ["butter", "dairy-cheese", "زبدة بلدي، ٢٥٠ جم", "Baladi Butter, 250 g", P(11978743), 130, { sold90: 102 }],
    ["feta-cubes", "dairy-cheese", "جبنة فيتا، ٥٠٠ جم", "Feta Cubes, 500 g", P(19460144), 95, { sold90: 87 }],
    ["mountain-tomme", "dairy-cheese", "جبنة قديمة معتّقة، ٢٥٠ جم", "Aged Farm Cheese, 250 g", P(9494774), 160, { sold90: 46 }],
    // Coffee & tea
    ["clay-teapot", "coffee-tea", "براد شاي فخار", "Clay Teapot", P(12755354), 260, { sold90: 28 }],
    ["herbal-tea", "coffee-tea", "خلطة أعشاب، ١٠٠ جم", "Herbal Tea Blend, 100 g", P(28448494), 65, { sold90: 58 }],
    ["coffee-beans", "coffee-tea", "بن محوّج، ٢٥٠ جم", "Spiced Coffee Beans, 250 g", P(4129105), 190, { sold90: 71 }],
    ["black-tea", "coffee-tea", "شاي أسود صعيدي، ٢٥٠ جم", "Saidi Black Tea, 250 g", P(6341404), 60, { sold90: 96 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
