/**
 * Beity's demo store and own content (Beity, a kitchen shop: tableware,
 * prep, storage and linen). Beity has no pack of its own (its row in
 * `NICHE_TEMPLATES` is `own`), so its copy lives here, in kit slots, and a
 * future kitchen pack replaces it through the binds. Copy kept from the tree
 * template where it was true for any kitchen shop; its budget shelf, the
 * week's offers and its open-box promise are gone (no offers, no promised
 * service), and so are the ratings (no invented figures).
 *
 * Photos: Pexels, checked by eye with the tree template (2026-10-23):
 * stoneware and boards on a shelf, olive wood boards, silicone spatulas in a
 * drawer, jar shelves, painted mugs, a wooden spoon, stacked plates, a
 * utensil pot, a linen tablecloth, speckled cups, tea towels and a tableware
 * flat lay. No people, no hands, no logos. No new photo was added.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  tablewareBanner: pexels(6213678),
  prepBanner: pexels(3722564),
  storageBanner: pexels(4440173),
  dinnerSet: pexels(6213678, 900),
  mugPair: pexels(7674564, 900),
  boards: pexels(6208155, 900),
  utensils: pexels(6692134, 900),
  jarShelves: pexels(4440173, 900),
  jarRack: pexels(10252345, 900),
  tablecloth: pexels(10610004, 900),
  stackedPlates: pexels(8903358, 900),
  utensilPot: pexels(7303732, 900),
  speckledCups: pexels(4259833, 900),
  towels: pexels(4794849, 900),
  spatulas: pexels(3722564, 900),
  flatLay: pexels(3847465),
};

const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

const STORE = demoStore({
  name: L("بيتي", "Beity"),
  description: L("كل ما يحتاجه المطبخ في مكان واحد.", "Everything the kitchen needs, in one place."),
  categories: [
    ["tableware", "أدوات السفرة", "Tableware", PHOTOS.stackedPlates],
    ["prep", "التحضير", "Prep", PHOTOS.utensilPot],
    ["storage", "التخزين", "Storage", PHOTOS.jarRack],
    ["linen", "مفارش", "Linen", PHOTOS.towels],
  ],
  // Newest first. Tableware holds four, so the category carousel (the 1st category) fills its row of four.
  products: [
    ["stoneware-dinner-set", "tableware", "طقم عشاء حجري لستة أفراد", "Stoneware Dinner Set for Six", PHOTOS.dinnerSet, 2450, { isFeatured: true, sold90: 132 }],
    ["hand-painted-mug-pair", "tableware", "كوبان مرسومان يدويًا", "Hand-Painted Mug Pair", PHOTOS.mugPair, 420, { sold90: 88 }],
    ["olive-wood-board-set", "prep", "طقم ألواح زيتون ٣ قطع", "Olive Wood Board Set of 3", PHOTOS.boards, 690, { sold90: 104 }],
    ["beech-utensil-set", "prep", "طقم معالق زان ٥ قطع", "Beech Utensil Set of 5", PHOTOS.utensils, 340, { compareAtPrice: 420, sold90: 61 }],
    ["glass-jar-set", "storage", "٦ برطمانات زجاجية بغطاء محكم", "Glass Jar Set of 6", PHOTOS.jarShelves, 560, { sold90: 39 }],
    ["linen-tablecloth", "linen", "مفرش طاولة كتان", "Linen Tablecloth", PHOTOS.tablecloth, 450, { sold90: 47 }],
    ["speckled-cup-set", "tableware", "طقم فناجين منقطة", "Speckled Cup & Saucer Set", PHOTOS.speckledCups, 780, { sold90: 52 }],
    ["striped-tea-towels", "linen", "فوط مطبخ مقلمة ٤ قطع", "Striped Tea Towels, Set of 4", PHOTOS.towels, 280, { sold90: 70 }],
    ["silicone-spatula-set", "prep", "طقم مغارف سيليكون", "Silicone Spatula Set", PHOTOS.spatulas, 260, { compareAtPrice: 320, inStock: false, sold90: 95 }],
    ["stoneware-plate-stack", "tableware", "أطباق حجرية ٤ قطع", "Stoneware Plates, Set of 4", PHOTOS.stackedPlates, 690, { sold90: 18 }],
  ],
});

/** No ratings: a template shows no invented figures (`demoStore` gives every product one). */
export const DEMO = { ...STORE, products: STORE.products.map((product) => ({ ...product, rating: null })) };

const NO_SPAM = L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time.");

const BROKEN = {
  question: L("ماذا لو وصل طبق مكسور؟", "What if a plate arrives broken?"),
  answer: L("تواصل معنا، وراجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "Contact us, and see the exchange and return policy page."),
};

/** Beity's copy and photos in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أدوات السفرة والمطبخ والتخزين", "Tableware, kitchen and storage"),
    L("تفاصيل واضحة لكل منتج", "Clear details for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  // The slides' links, in order: the hero (tableware), then prep and storage.
  nav: [
    { label: L("أدوات السفرة", "Tableware"), href: search("طقم") },
    { label: L("التحضير", "Prep"), href: search("لوح") },
    { label: L("التخزين", "Storage"), href: search("برطمان") },
  ],
  hero: {
    alt: L("أطباق حجرية وألواح خشبية على رف", "Stoneware and wooden boards on a shelf"),
    eyebrow: L("أدوات السفرة", "Tableware"),
    title: L("أطباق وأطقم للسفرة", "Plates and sets for the table"),
    line: L("أطباق وأوعية وأكواب، أطقم أو بالقطعة.", "Plates, bowls and glasses, as sets or singles."),
    cta: L("تسوّق أدوات السفرة", "Shop tableware"),
  },
  slides: [
    {
      alt: L("مغارف سيليكون ملونة في درج المطبخ", "Colourful silicone spatulas in a kitchen drawer"),
      eyebrow: L("التحضير", "Prep"),
      title: L("أدوات للطبخ اليومي", "Tools for daily cooking"),
      line: L("مغارف سيليكون وألواح تقطيع وملاعق.", "Silicone spatulas, chopping boards and spoons."),
      cta: L("تسوّق التحضير", "Shop prep"),
    },
    {
      alt: L("برطمانات زجاجية على رفوف بيضاء", "Glass jars on white shelves"),
      eyebrow: L("التخزين", "Storage"),
      title: L("برطمانات وعلب للتخزين", "Jars and boxes for storage"),
      line: L("برطمانات وعلب يمكن رصّها فوق بعضها.", "Jars and boxes that stack neatly."),
      cta: L("تسوّق التخزين", "Shop storage"),
    },
  ],
  categories: {
    title: L("الأقسام", "Departments"),
    line: L("من السفرة إلى التحضير والتخزين.", "From the table to prep and storage."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث أدوات السفرة والمطبخ في المتجر.", "The newest tableware and kitchen tools in the store."),
    },
  },
  features: {
    eyebrow: L("لماذا نحن", "Why us"),
    title: L("ما يميز منتجاتنا", "What sets our products apart"),
    items: [
      { title: L("خامات واضحة", "Clear materials"), line: L("الخامة مذكورة لكل منتج.", "Every product lists its material.") },
      { title: L("مقاسات واضحة", "Clear sizes"), line: L("المقاس والسعة لكل قطعة.", "Size and capacity for every piece.") },
      { title: L("تشكيلة متنوعة", "A wide range"), line: L("للسفرة والتحضير والتخزين.", "For the table, prep and storage.") },
      { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن منتج.", "With any question about a product.") },
    ],
  },
  story: {
    alt: L("أطباق وأكواب سيراميك من أعلى", "Ceramic plates, bowls and mugs from above"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أدوات مطبخ لكل يوم", "Kitchen tools for every day"),
    text: L("نختار أطقم سفرة وألواحًا وبرطمانات ومفارش تتحمّل الاستخدام اليومي.", "We pick tableware, boards, jars and linen made for daily use."),
    cta: L("حكايتنا", "Our story"),
  },
  trust: [
    { title: L("خامات واضحة", "Clear materials"), line: L("الخامة مذكورة لكل منتج", "Every product lists its material") },
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("المقاس والسعة لكل قطعة", "Size and capacity for every piece") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease") },
  newsletter: {
    title: L("جديد المطبخ", "New for the kitchen"),
    line: L("أطقم وأدوات جديدة في بريدك الإلكتروني.", "New sets and tools in your inbox."),
    note: NO_SPAM,
  },
  footer: { line: L("كل ما يحتاجه المطبخ في مكان واحد.", "Everything the kitchen needs, in one place.") },
  about: {
    line: L("كل ما يحتاجه المطبخ في مكان واحد.", "Everything the kitchen needs, in one place."),
    alt: L("أطباق وأكواب سيراميك من أعلى", "Ceramic plates, bowls and mugs from above"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أدوات مطبخ لكل يوم", "Kitchen tools for every day"),
    text: L("نختار أطقم سفرة وألواحًا وبرطمانات ومفارش تتحمّل الاستخدام اليومي.", "We pick tableware, boards, jars and linen made for daily use."),
    more: L("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن طلب أو منتج.", "Contact us with any question about an order or a product."),
    heading: L("عن طلب أو منتج", "About an order or a product"),
  },
  faq: {
    line: L("المنتجات والتوصيل والاسترجاع.", "Products, delivery and returns."),
    ...BROKEN,
    items: [
      {
        question: L("أين أجد خامة المنتج ومقاسه؟", "Where do I find a product's material and size?"),
        answer: L("الخامة والمقاس والسعة مذكورة في صفحة كل منتج.", "The material, size and capacity are on every product's page."),
      },
      {
        question: L("هل الأطباق مناسبة لغسالة الأطباق؟", "Are the plates dishwasher safe?"),
        answer: L("طريقة الغسل مذكورة في صفحة كل منتج.", "Each product's page says how to wash it."),
      },
      {
        question: L("كيف يتم التوصيل؟", "How does delivery work?"),
        answer: L("تظهر طرق التوصيل وتكلفته عند إتمام الطلب حسب عنوانك.", "Delivery options and their cost are shown at checkout for your address."),
      },
      BROKEN,
    ],
  },
  photos: {
    hero: { wide: PHOTOS.tablewareBanner },
    slides: [PHOTOS.prepBanner, PHOTOS.storageBanner],
    story: PHOTOS.flatLay,
  },
};
