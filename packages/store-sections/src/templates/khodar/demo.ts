/**
 * Khodar's demo store and its own content (`khodar` with no niche pack):
 * Khodra Express, a fruit and veg shop, the tree look's catalogue (Pexels,
 * each checked by eye 2026-10-21: a market of vegetable baskets, a fruit and
 * veg tote, fresh herbs, a juicer with oranges, tomatoes, mangoes, oranges,
 * bananas, potatoes, aubergines and lemons; no people, no hands, no logos).
 * The demo shop's name drops the theme's (Khodar Express → Khodra Express):
 * the theme's name may not sit in its own copy.
 *
 * Hero: the market baskets (37321079), wide and as the phone crop; story and
 * about: the tote of fruit and veg (16999667). Dropped from the tree look:
 * the 3 pm cut-off and delivery steps (a template promises no delivery time),
 * the buyer quote and the ratings (no invented figures).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  market: pexels(37321079, 900),
  marketWide: pexels(37321079, 1600),
  tote: pexels(16999667, 900),
  toteWide: pexels(16999667, 1200),
  herbs: pexels(4113927, 900),
  juicer: pexels(14510445, 900),
  tomatoes: pexels(29479888, 900),
  mango: pexels(30620864, 900),
  oranges: pexels(8639570, 900),
  bananas: pexels(31558745, 900),
  potatoes: pexels(36400786, 900),
  aubergines: pexels(39206252, 900),
  lemons: pexels(31428126, 900),
};

/** Khodar's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("خضار وفاكهة وورقيات", "Fruit, veg and greens"),
    L("الوزن والسعر واضحان لكل منتج", "Clear weight and price for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  labels: { search: L("ابحث عن طماطم، مانجو، ورقيات…", "Search tomatoes, mango, greens…") },
  footer: { line: L("خضار وفاكهة وورقيات وصناديق.", "Fruit, veg, greens and boxes.") },
  hero: {
    alt: L("سلال خضار في السوق", "Baskets of vegetables at the market"),
    eyebrow: L("خضار وفاكهة", "Fruit and veg"),
    title: L("ماذا تحتاج اليوم؟", "What do you need today?"),
    line: L("اكتب اسم الصنف، أو تصفّح الأقسام.", "Type what you need, or browse the sections."),
    cta: L("تسوّق الكل", "Shop all"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by section"), line: L("خضار وفاكهة وورقيات وصناديق وعصائر.", "Fruit, veg, greens, boxes and juicing.") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الأصناف التي يطلبها العملاء أكثر.", "What shoppers order most.") } },
  story: {
    alt: L("حقيبة قماش بها خضار وفاكهة", "A tote of fruit and vegetables"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("خضار وفاكهة مختارة بعناية", "Fruit and veg chosen with care"),
    text: L("نفرز الخضار والفاكهة بعناية، ونعرض الوزن والنوع لكل منتج بوضوح.", "We sort fruit and veg with care and show every product's weight and variety clearly."),
    cta: L("اعرف المزيد", "Read more"),
  },
  trust: [
    { title: L("الوزن واضح", "Clear weights"), line: L("لكل منتج وزنه وسعره", "Weight and price on every product") },
    { title: L("تشكيلة متنوعة", "A full range"), line: L("خضار وفاكهة وورقيات", "Fruit, veg and greens") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("أصناف الموسم أولًا بأول", "The season's produce as it lands"),
    line: L("رسالة عن الخضار والفاكهة الجديدة في المتجر.", "A letter about the new fruit and veg in the shop."),
  },
  about: {
    line: L("خضار وفاكهة طازجة.", "Fresh fruit and veg."),
    alt: L("حقيبة قماش بها خضار وفاكهة", "A tote of fruit and vegetables"),
    title: L("خضار وفاكهة مختارة بعناية", "Fruit and veg chosen with care"),
    text: L(
      "نفرز الخضار والفاكهة بعناية، ونعرض الوزن والنوع لكل منتج بوضوح.\nولأي سؤال عن منتج أو طلب، تواصل معنا.",
      "We sort fruit and veg with care and show every product's weight and variety clearly.\nFor any question about a product or an order, contact us.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسأل عن طلب أو صندوق.", "Ask about an order or a box.") },
  faq: {
    line: L("الطلب والصناديق والحفظ.", "Ordering, boxes and storage."),
    items: [
      { question: L("كيف أحفظ الخضار والفاكهة؟", "How should I store fruit and veg?"), answer: L("احفظ الورقيات في الثلاجة، والطماطم والموز في مكان بارد بعيدًا عن الشمس.", "Keep greens in the fridge, and tomatoes and bananas somewhere cool, out of the sun.") },
      { question: L("ماذا يوجد في الصندوق؟", "What is in a box?"), answer: L("محتوى كل صندوق ووزنه في صفحته.", "Each box's contents and weight are on its page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.marketWide, tall: PHOTOS.market }, story: PHOTOS.toteWide },
};

export const DEMO = demoStore({
  name: L("خضرة إكسبريس", "Khodra Express"),
  description: L("خضار وفاكهة وورقيات طازجة.", "Fresh fruit, veg and greens."),
  categories: [
    ["produce", "خضار وفاكهة", "Fruit & veg", PHOTOS.tomatoes],
    ["greens", "ورقيات", "Greens", PHOTOS.herbs],
    ["boxes", "صناديق", "Boxes", PHOTOS.market],
    ["citrus", "موالح", "Citrus", PHOTOS.oranges],
    ["juice", "عصائر", "Juice", PHOTOS.juicer],
  ],
  products: [
    ["weekly-veg-box", "boxes", "بوكس خضار الأسبوع", "Weekly Veg Box", PHOTOS.market, 260, { isFeatured: true, sold90: 320 }],
    ["fruit-veg-basket", "boxes", "سلة خضار وفاكهة", "Fruit & Veg Basket", PHOTOS.tote, 320, { sold90: 144 }],
    ["greens-bundle", "greens", "باقة ورقيات", "Greens Bundle", PHOTOS.herbs, 140, { sold90: 96 }],
    ["juice-box", "juice", "بوكس العصير", "Juice Box", PHOTOS.juicer, 290, { compareAtPrice: 340, sold90: 41 }],
    ["tomatoes-1kg", "produce", "طماطم بلدي ١ كيلو", "Local Tomatoes, 1 kg", PHOTOS.tomatoes, 25, { sold90: 410 }],
    ["mango-1kg", "produce", "مانجو عويس ١ كيلو", "Awees Mango, 1 kg", PHOTOS.mango, 70, { sold90: 230 }],
    ["oranges-3kg", "citrus", "برتقال أبو سُرة ٣ كيلو", "Navel Oranges, 3 kg", PHOTOS.oranges, 60, { sold90: 180 }],
    ["bananas-1kg", "produce", "موز ١ كيلو", "Bananas, 1 kg", PHOTOS.bananas, 35, { sold90: 260 }],
    ["potatoes-2kg", "produce", "بطاطس ٢ كيلو", "Potatoes, 2 kg", PHOTOS.potatoes, 40, { sold90: 200 }],
    ["aubergines-peppers", "produce", "باذنجان وفلفل رومي", "Aubergines & Peppers", PHOTOS.aubergines, 45, { inStock: false, sold90: 70 }],
    ["lemons-1kg", "produce", "ليمون بلدي ١ كيلو", "Local Lemons, 1 kg", PHOTOS.lemons, 30, { compareAtPrice: 40, sold90: 150 }],
  ],
});
