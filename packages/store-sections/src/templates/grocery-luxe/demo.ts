/**
 * Mazaq's demo store and its own content (`grocery-luxe` with no niche
 * pack): a fine grocer, the tree look's catalogue (Pexels, each checked by
 * eye 2026-10-28: food on light, neutral backgrounds only, no people or
 * hands, no labels or brands, none used twice). Video 9020663 (home.ts),
 * poster from the same video. Story: 33035363 (a cheese board); about:
 * 9105966 (honey jars). Tiles: 14199600, 33329205, 34936588, 8581011,
 * 37006558, 33074061.
 *
 * Dropped from the tree look: the shop's address, phone, email and opening
 * hours (a seller's facts) and the ratings (no invented figures).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels, pexelsVideoPoster } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  heroPoster: pexelsVideoPoster(9020663),
  cheeseBoard: pexels(33035363, 1200),
  honeyJars: pexels(9105966, 1200),
  // Category tiles.
  catFruits: pexels(14199600, 1200),
  catVegetables: pexels(33329205, 1200),
  catBakery: pexels(34936588, 1200),
  catPantry: pexels(8581011, 1200),
  catDairy: pexels(37006558, 1200),
  catCoffee: pexels(33074061, 1200),
};

/** Mazaq's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("فاكهة وخضار وجبن وعسل مختار", "Chosen fruit, vegetables, cheese and honey"),
    L("أوزان وتفاصيل واضحة لكل منتج", "Clear weights and details for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("بقالة فاخرة: فاكهة مختارة وجبن وعسل ومخبوزات.", "A fine grocer: chosen fruit, cheese, honey and bakes.") },
  hero: {
    alt: L("طماطم وفلفل وثوم وبروكلي طازج بقطرات الماء", "Wet tomatoes, peppers, garlic and broccoli up close"),
    eyebrow: L("تشكيلة الموسم", "The season’s selection"),
    title: L("خضار وفاكهة وجبن وعسل", "Produce, cheese and honey"),
    line: L("خضار وفاكهة موسمية، وجبن وعسل ومكسرات، ومخبوزات وقهوة وشاي.", "Seasonal fruit and vegetables, cheese, honey and nuts, bakes, coffee and tea."),
    cta: L("تسوّق المختارات", "Shop the selection"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by aisle") },
  products: { primary: { title: L("المفضّل عند عملائنا", "Our customers’ favourites"), line: L("ما يطلبه العملاء أكثر من كل الأقسام.", "What customers order most, from every aisle.") } },
  story: {
    alt: L("لوح جبن وعنب ومكسرات على طاولة", "A cheese board with grapes and nuts"),
    eyebrow: L("كيف نختار", "How we choose"),
    title: L("منتجات مختارة بعناية", "Products chosen with care"),
    text: L("فاكهة وخضار موسمية، وجبن وعسل ومكسرات، مع الوزن والتفاصيل واضحة لكل منتج.", "Seasonal produce, cheese, honey and nuts, with the weight and details clear for every product."),
    cta: L("اعرف حكايتنا", "Our story"),
  },
  trust: [
    { title: L("أوزان واضحة", "Clear weights"), line: L("لكل منتج وزنه وتفاصيله", "Weight and details on every product") },
    { title: L("أقسام مختارة", "Chosen aisles"), line: L("فاكهة وجبن وعسل ومخبوزات", "Fruit, cheese, honey and bakes") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اشترك في نشرتنا البريدية", "Join our newsletter"),
    line: L("أخبار المنتجات الموسمية الجديدة ووصفات بسيطة.", "News of new seasonal products and simple recipes."),
  },
  about: {
    line: L("بقالة فاخرة ومنتجات مختارة.", "A fine grocer of chosen products."),
    alt: L("وعاءان من العسل الطبيعي على صينية خشبية", "Two jars of honey on a wooden tray"),
    title: L("منتجات مختارة من السوق", "Chosen from the market"),
    text: L(
      "فاكهة وخضار ومخبوزات وجبن وعسل ومكسرات وقهوة، بأوزان وتفاصيل واضحة.\nولأي سؤال عن منتجاتنا، تواصل معنا.",
      "Fruit, vegetables, bakes, cheese, honey, nuts and coffee, with clear weights and details.\nFor any question about our products, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("لديك سؤال عن منتج؟", "A question about a product?") },
  faq: {
    line: L("المنتجات والأوزان والطلبات.", "Products, weights and orders."),
    items: [
      { question: L("كيف أحفظ الجبن والألبان؟", "How should I store cheese and dairy?"), answer: L("احفظها في الثلاجة فور الاستلام، وراجع التاريخ المكتوب على كل عبوة.", "Keep them in the fridge once they arrive and check the date on each pack.") },
      { question: L("أين أجد وزن المنتج؟", "Where do I find a product's weight?"), answer: L("الوزن أو العدد مكتوب في اسم كل منتج وصفحته.", "The weight or count is in each product's name and on its page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroPoster, tall: PHOTOS.heroPoster }, story: PHOTOS.cheeseBoard, about: PHOTOS.honeyJars },
};

export const DEMO = demoStore({
  name: L("مذاق", "Mazaq"),
  description: L("بقالة فاخرة: فاكهة مختارة وجبن وعسل ومخبوزات.", "A fine grocer: chosen fruit, cheese, honey and bakes."),
  categories: [
    ["fruits", "فواكه", "Fruits", PHOTOS.catFruits],
    ["vegetables", "خضار", "Vegetables", PHOTOS.catVegetables],
    ["bakery", "مخبوزات", "Bakery", PHOTOS.catBakery],
    ["pantry", "المؤن والمكسرات", "Pantry, nuts & honey", PHOTOS.catPantry],
    ["dairy-cheese", "ألبان وجبن", "Dairy & cheese", PHOTOS.catDairy],
    ["coffee-tea", "قهوة وشاي", "Coffee & tea", PHOTOS.catCoffee],
  ],
  products: [
    // Fruits
    ["fresh-figs", "fruits", "تين طازج، علبة ٥٠٠ جم", "Fresh Figs, 500 g", P(5475178), 185, { isFeatured: true, sold90: 142 }],
    ["pomegranates", "fruits", "رمان منفلوطي، ١ كجم", "Manfalouty Pomegranates, 1 kg", P(6956386), 65, { sold90: 118 }],
    ["lemons", "fruits", "ليمون أضاليا، ١ كجم", "Adalia Lemons, 1 kg", P(37654710), 45, { sold90: 96 }],
    ["cherries", "fruits", "كريز أحمر، علبة ٢٥٠ جم", "Red Cherries, 250 g", P(109274), 240, { compareAtPrice: 280, sold90: 74 }],
    ["pears", "fruits", "كمثرى، ١ كجم", "Pears, 1 kg", P(9457697), 95, { sold90: 51 }],
    ["avocados", "fruits", "أفوكادو هاس، ٣ حبات", "Hass Avocados, 3 pcs", P(4352092), 120, { sold90: 88 }],
    ["watermelon-wedges", "fruits", "بطيخ مقطّع، علبة ١ كجم", "Watermelon Wedges, 1 kg box", P(3429784), 55, { sold90: 63, inStock: false }],
    ["blueberries", "fruits", "توت أزرق، علبة ١٢٥ جم", "Blueberries, 125 g", P(1765022), 160, { sold90: 102 }],
    // Vegetables
    ["asparagus", "vegetables", "هليون أخضر، ربطة ٢٥٠ جم", "Green Asparagus, 250 g", P(4033043), 145, { sold90: 39 }],
    ["garlic-bulbs", "vegetables", "ثوم بلدي، ٥٠٠ جم", "Local Garlic, 500 g", P(6576763), 60, { sold90: 133 }],
    ["beetroot", "vegetables", "بنجر بالعرش، ١ كجم", "Beetroot with Leaves, 1 kg", P(5758605), 35, { sold90: 47 }],
    ["purple-eggplant", "vegetables", "باذنجان رومي، ١ كجم", "Purple Eggplant, 1 kg", P(5644866), 30, { sold90: 71 }],
    ["baby-spinach", "vegetables", "سبانخ صغيرة، ٢٠٠ جم", "Baby Spinach, 200 g", P(4506881), 40, { compareAtPrice: 48, sold90: 84 }],
    ["sweet-corn", "vegetables", "ذرة حلوة، ٢ كوز", "Sweet Corn, 2 cobs", P(38519270), 30, { sold90: 58 }],
    ["red-chilies", "vegetables", "فلفل حار أحمر، ١٠٠ جم", "Red Chilies, 100 g", P(5957547), 20, { sold90: 42 }],
    ["mini-bell-peppers", "vegetables", "فلفل ألوان ميني، ٥٠٠ جم", "Mini Bell Peppers, 500 g", P(7657012), 70, { sold90: 66 }],
    // Bakery
    ["french-macarons", "bakery", "ماكرون فرنسي، ١٢ قطعة", "French Macarons, 12 pcs", P(15779770), 360, { isFeatured: true, sold90: 77 }],
    ["hazelnut-eclairs", "bakery", "إكلير بالبندق، ٤ قطع", "Hazelnut Éclairs, 4 pcs", P(5978248), 220, { sold90: 64 }],
    ["berry-tart", "bakery", "تارت التوت", "Berry Tart", P(38673820), 95, { sold90: 38 }],
    ["butter-croissant", "bakery", "كرواسون فرنسي بالزبدة", "French Butter Croissant", P(15023803), 45, { sold90: 212 }],
    ["pistachio-baklava", "bakery", "بقلاوة بالفستق، ٥٠٠ جم", "Pistachio Baklava, 500 g", P(33066196), 420, { compareAtPrice: 470, sold90: 93 }],
    ["cheesecake-slice", "bakery", "تشيز كيك بالتوت", "Berry Cheesecake Slice", P(1126359), 110, { sold90: 45 }],
    ["bagels", "bakery", "بيغل سادة، ٤ قطع", "Plain Bagels, 4 pcs", P(8599524), 80, { sold90: 29 }],
    ["pretzels", "bakery", "بريتزل بالملح، ٦ قطع", "Salted Pretzels, 6 pcs", P(18354020), 90, { sold90: 24 }],
    // Pantry
    ["raw-almonds", "pantry", "لوز نيء، ٥٠٠ جم", "Raw Almonds, 500 g", P(57042), 340, { sold90: 81 }],
    ["pistachios", "pantry", "فستق حلبي محمص، ٥٠٠ جم", "Roasted Pistachios, 500 g", P(1799307), 480, { isFeatured: true, sold90: 97 }],
    ["walnut-halves", "pantry", "عين جمل أنصاف، ٢٥٠ جم", "Walnut Halves, 250 g", P(34415576), 230, { sold90: 55 }],
    ["blossom-honey", "pantry", "عسل زهر البرسيم، ٥٠٠ جم", "Clover Blossom Honey, 500 g", P(5634212), 260, { sold90: 124 }],
    ["medjool-dates", "pantry", "بلح مجدول، ١ كجم", "Medjool Dates, 1 kg", P(12042620), 390, { compareAtPrice: 440, sold90: 109 }],
    ["cinnamon-sticks", "pantry", "قرفة عيدان، ١٠٠ جم", "Cinnamon Sticks, 100 g", P(5475175), 75, { sold90: 48 }],
    ["dark-chocolate", "pantry", "شوكولاتة داكنة ٧٠٪، ١٠٠ جم", "Dark Chocolate 70%, 100 g", P(6167328), 120, { sold90: 72 }],
    ["dried-apricots", "pantry", "مشمش مجفف، ٢٥٠ جم", "Dried Apricots, 250 g", P(4499215), 140, { sold90: 36 }],
    // Dairy & cheese
    ["camembert", "dairy-cheese", "جبنة كممبير، ٢٥٠ جم", "Camembert, 250 g", P(5202250), 290, { sold90: 41 }],
    ["farm-butter", "dairy-cheese", "زبدة فلاحي، ٢٥٠ جم", "Farm Butter, 250 g", P(10165696), 140, { sold90: 87 }],
    ["fresh-milk", "dairy-cheese", "حليب بقري طازج، ١ لتر", "Fresh Cow’s Milk, 1 L", P(5946755), 45, { sold90: 156 }],
    ["feta", "dairy-cheese", "جبنة فيتا، ٤٠٠ جم", "Feta, 400 g", P(6128854), 110, { sold90: 68 }],
    // Coffee & tea
    ["roasted-coffee-beans", "coffee-tea", "بن محمص وسط، ٢٥٠ جم", "Medium Roast Coffee Beans, 250 g", P(12007828), 260, { sold90: 79 }],
    ["hibiscus-tea", "coffee-tea", "كركديه أسواني، ٢٠٠ جم", "Aswan Hibiscus, 200 g", P(38293145), 70, { sold90: 53 }],
    ["fresh-mint-tea", "coffee-tea", "شاي أخضر بالنعناع، ٢٥ كيس", "Green Mint Tea, 25 bags", P(36228288), 85, { sold90: 44 }],
    ["espresso-blend", "coffee-tea", "خلطة إسبريسو، ٢٥٠ جم", "Espresso Blend, 250 g", P(11160148), 290, { sold90: 62 }],
  ],

});
