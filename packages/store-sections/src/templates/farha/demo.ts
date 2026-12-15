/**
 * Farha's demo store and its own content (`farha` with no niche pack): the
 * tree look's toy shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-23): numbered
 * blocks, a wooden tool kit laid flat, wooden animals on a stack of books,
 * loose bricks, wooden animals on a sill, toy dinosaurs, a rainbow stacker,
 * natural blocks, a grey ring stacker, small safari figures and a play corner
 * with a canopy. No people, no hands, no logos; no new photo. The slideshow
 * keeps the tree carousel's three scenes (311269, 7269570, 3661201); banner:
 * the wooden animals on a sill (3663061); about: the play corner (7055872).
 *
 * Gone with the tree look: the age finder and the age lines (a template
 * makes no age or safety claim for a toy), and the parents' quotes (no
 * invented reviews).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  numberBlocksWide: pexels(311269, 1920),
  numberBlocks: pexels(311269, 900),
  toolKitWide: pexels(7269570, 1920),
  toolKit: pexels(7269570, 900),
  animalsOnBooksWide: pexels(3661201, 1920),
  animalsOnBooks: pexels(3661201, 900),
  bricks: pexels(4491702, 900),
  woodenAnimals: pexels(3663061, 900),
  woodenAnimalsWide: pexels(3663061, 1600),
  dinosOrange: pexels(8014537, 900),
  dinosBrown: pexels(8014582, 900),
  rainbow: pexels(38695466, 900),
  naturalBlocks: pexels(31061855, 900),
  stacker: pexels(9271758, 900),
  safari: pexels(1319572, 900),
  playCorner: pexels(7055872, 1600),
};

const NEW = "/products?sort=newest";
const BEST = "/products?sort=popularity";

/** Farha's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("مكعبات وألعاب تمثيل وكتب", "Blocks, pretend play and books"),
    L("الخامة وعدد القطع في صفحة كل لعبة", "Material and piece count on every toy's page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  // The slides' buttons go to these, in order (not drawn in the header).
  nav: [
    { label: L("كل الألعاب", "All toys"), href: "/products" },
    { label: L("الأكثر طلبًا", "Best sellers"), href: BEST },
    { label: L("وصل حديثًا", "New in"), href: NEW },
  ],
  footer: { line: L("مكعبات وألعاب تمثيل وكتب مصوّرة للأطفال.", "Blocks, pretend play and picture books for kids.") },
  hero: {
    alt: L("مكعبات خشب ملونة عليها أرقام", "Colourful wooden blocks with numbers"),
    eyebrow: L("ألعاب التركيب", "Building"),
    title: L("مكعبات وألعاب تركيب", "Blocks and building toys"),
    line: L("أطقم مكعبات خشب وقطع تركيب بألوان كثيرة.", "Wooden block sets and building bricks in many colours."),
    cta: L("تسوّق الألعاب", "Shop toys"),
  },
  slides: [
    {
      alt: L("أدوات لعب خشبية ومكعبات على الأرض", "A wooden toy tool kit and blocks on the floor"),
      eyebrow: L("لعب تمثيلي", "Pretend play"),
      title: L("ألعاب تمثيل الأدوار", "Role-play toys"),
      line: L("أدوات خشبية ومجسمات حيوانات.", "Wooden tool kits and animal figures."),
      cta: L("تسوّق الأكثر طلبًا", "Shop best sellers"),
    },
    {
      alt: L("حيوانات خشبية فوق كومة كتب", "Wooden animals on a stack of books"),
      eyebrow: L("كتب", "Books"),
      title: L("كتب مصوّرة للأطفال", "Picture books for kids"),
      line: L("قصص مصوّرة بالعربية والإنجليزية.", "Picture stories in Arabic and English."),
      cta: L("تسوّق الجديد", "Shop new in"),
    },
  ],
  categories: { title: L("اكتشف الأقسام", "Explore the categories") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الألعاب التي يختارها العملاء أكثر.", "The toys customers pick most.") } },
  banner: {
    alt: L("حيوانات خشبية على حافة نافذة", "Wooden animals on a window sill"),
    eyebrow: L("لعب تمثيلي", "Pretend play"),
    title: L("حيوانات ومجسمات للعب", "Animals and figures to play with"),
    line: L("حيوانات خشبية ومجسمات سفاري وديناصورات.", "Wooden animals, safari figures and dinosaurs."),
    cta: L("تسوّق الألعاب", "Shop toys"),
  },
  features: {
    title: L("في صفحة كل لعبة", "On every toy's page"),
    items: [
      { title: L("الخامة", "Material"), line: L("خشب أو بلاستيك أو قماش، مكتوبة بوضوح.", "Wood, plastic or fabric, clearly listed.") },
      { title: L("عدد القطع", "Pieces"), line: L("عدد قطع كل طقم مكتوب في صفحته.", "Each set's page lists its piece count.") },
      { title: L("المقاس", "Size"), line: L("أبعاد اللعبة وصور من أكثر من زاوية.", "The toy's size, with photos from several angles.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن لعبة.", "Contact us with any question about a toy.") },
    ],
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("الخامة وعدد القطع لكل لعبة", "Material and pieces for every toy") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("مكعبات وألعاب تمثيل وكتب", "Blocks, pretend play and books") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الألعاب الجديدة أولًا", "Hear about new toys first"),
    line: L("نراسلك عند وصول ألعاب وكتب جديدة.", "We write when new toys and books arrive."),
  },
  about: {
    line: L("ألعاب وكتب للأطفال.", "Toys and books for kids."),
    alt: L("ركن لعب بطاولة صغيرة وخيمة قماش", "A play corner with a small table and a fabric canopy"),
    title: L("ألعاب نختارها بعناية", "Toys we choose with care"),
    text: L(
      "نختار مكعبات وأدوات خشبية ومجسمات وكتبًا مصوّرة، ونكتب الخامة وعدد القطع لكل لعبة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose blocks, wooden tool kits, figures and picture books, and list the material and piece count of every toy.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي لعبة أو كتاب.", "Ask us about any toy or book."),
  },
  faq: {
    line: L("الألعاب والقطع والطلبات.", "Toys, pieces and orders."),
    items: [
      { question: L("أين أجد خامة اللعبة وعدد قطعها؟", "Where do I find a toy's material and pieces?"), answer: L("الخامة وعدد القطع مكتوبة في صفحة كل لعبة.", "Each toy's page lists its material and piece count.") },
      {
        question: L("ماذا أفعل إذا كانت قطعة ناقصة؟", "What if a piece is missing?"),
        answer: L("تواصل معنا باسم اللعبة وصورة لها، وراجع صفحة سياسات المتجر.", "Contact us with the toy's name and a photo, and see the store's policy page."),
      },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.numberBlocksWide, tall: PHOTOS.numberBlocks },
    slides: [PHOTOS.toolKitWide, PHOTOS.animalsOnBooksWide],
    banner: PHOTOS.woodenAnimalsWide,
    story: PHOTOS.playCorner,
  },
};

export const DEMO = demoStore({
  name: L("فرحة", "Farha"),
  description: L("ألعاب وكتب للأطفال.", "Toys and books for kids."),
  categories: [
    ["build", "تركيب", "Building", PHOTOS.bricks],
    ["pretend", "لعب تمثيلي", "Pretend play", PHOTOS.toolKit],
    ["books", "كتب", "Books", PHOTOS.animalsOnBooks],
    ["baby", "الرضّع", "Baby", PHOTOS.rainbow],
    ["dinos", "ديناصورات", "Dinosaurs", PHOTOS.dinosOrange],
  ],
  products: [
    ["rainbow-block-set", "build", "مكعبات قوس قزح", "Rainbow Block Set", PHOTOS.numberBlocks, 650, { isFeatured: true, rating: 4.9, sold90: 180 }],
    ["wooden-tool-kit", "pretend", "حقيبة أدوات خشبية", "Wooden Tool Kit", PHOTOS.toolKit, 480, { sold90: 96 }],
    ["animal-friends-set", "pretend", "طقم الحيوانات", "Animal Friends Set", PHOTOS.woodenAnimals, 390, { sold90: 74 }],
    ["dinosaur-builders", "dinos", "ديناصورات تركيب", "Dinosaur Builders", PHOTOS.dinosOrange, 560, { sold90: 41 }],
    ["first-birthday-box", "baby", "علبة أول عيد ميلاد", "First Birthday Box", PHOTOS.rainbow, 1150, { compareAtPrice: 1350, isFeatured: true, sold90: 58 }],
    ["bedtime-stories-box", "books", "علبة قصص قبل النوم", "Bedtime Stories Box", PHOTOS.animalsOnBooks, 520, { rating: 4.8, sold90: 88 }],
    ["building-bricks-tub", "build", "علبة قطع تركيب ٣٠٠ قطعة", "Building Bricks Tub, 300 pieces", PHOTOS.bricks, 890, { rating: 4.8, sold90: 130 }],
    ["natural-blocks-bucket", "build", "دلو مكعبات خشب طبيعي", "Natural Wooden Blocks Bucket", PHOTOS.naturalBlocks, 720, { sold90: 52 }],
    ["stack-and-build-set", "build", "طقم حلقات للتركيب", "Stack & Build Rings", PHOTOS.stacker, 340, { sold90: 36 }],
    ["safari-figures", "pretend", "مجسمات حيوانات السفاري", "Safari Animal Figures", PHOTOS.safari, 240, { sold90: 66 }],
    ["dinosaur-figures", "dinos", "مجسمات ديناصورات", "Dinosaur Figures", PHOTOS.dinosBrown, 260, { compareAtPrice: 320, sold90: 40 }],
    ["baby-stacking-rings", "baby", "حلقات تركيب للرضّع", "Baby Stacking Rings", PHOTOS.stacker, 280, { inStock: false, sold90: 70 }],
  ],
});
