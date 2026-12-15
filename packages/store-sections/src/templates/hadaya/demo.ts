/**
 * Hadaya's demo store and its own content (`hadaya` with no niche pack): the
 * tree look's kids' gift shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-23): wrapped
 * boxes, numbered wooden blocks, a wooden tool kit, toy dinosaurs, wooden
 * safari animals, a wooden stacker, picture books, a classroom bookcase,
 * loose bricks and a wooden rainbow. No people, no hands, no logos; no new
 * photo. Hero: the wooden rainbow (38695466), as before; banner: the wrapped
 * boxes (1303087); about: the picture books (31024471).
 *
 * Gone with the tree look: the free gift wrap (a service the seller may not
 * offer), the suitable-age lines (no age claim) and the parents' quotes (no
 * invented reviews). The theme's name is the Arabic word for gifts, so its
 * own copy says it in the singular (the Liquid checks refuse a theme whose
 * name is in its copy).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  giftsSmall: pexels(1303087, 900),
  giftsWide: pexels(1303087, 1600),
  numberBlocks: pexels(311269, 900),
  toolKit: pexels(7269570, 900),
  dinos: pexels(8014537, 900),
  safari: pexels(3663061, 900),
  stacker: pexels(9271758, 900),
  books: pexels(31024471, 900),
  booksWide: pexels(31024471, 1200),
  readers: pexels(8364640, 900),
  bricks: pexels(4491702, 900),
  rainbowWide: pexels(38695466, 1600),
};

/** Hadaya's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ألعاب وكتب وعلب للمناسبات", "Toys, books and boxes for every occasion"),
    L("تصفّح حسب القسم والسعر", "Browse by category and price"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ألعاب وكتب وعلب للأطفال لكل مناسبة.", "Toys, books and boxes for kids, for every occasion.") },
  hero: {
    alt: L("قوس قزح خشب ولعبة أشكال على الأرض", "A wooden rainbow and a shape sorter on the floor"),
    eyebrow: L("أعياد الميلاد والمناسبات", "Birthdays and occasions"),
    title: L("هدية لكل مناسبة", "A gift for every occasion"),
    line: L("ألعاب وكتب وعلب جاهزة، تتصفحها حسب القسم والسعر.", "Toys, books and ready boxes, to browse by category and price."),
    cta: L("تسوّق الآن", "Shop now"),
    badges: [L("عيد ميلاد", "Birthdays"), L("مولود جديد", "New baby"), L("العيد", "Eid")],
  },
  categories: { title: L("ماذا يحب أن يلعب؟", "What do they love to play with?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الألعاب والكتب التي يختارها العملاء أكثر.", "The toys and books customers pick most.") } },
  banner: {
    alt: L("علب ملفوفة بورق وشرائط", "Boxes wrapped in paper and ribbons"),
    eyebrow: L("علب جاهزة", "Ready boxes"),
    title: L("علبة لكل حفلة", "A box for every party"),
    line: L("علب فيها ألعاب وكتب مختارة معًا.", "Boxes of toys and books chosen to go together."),
    cta: L("تسوّق العلب", "Shop boxes"),
  },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("صور ومواصفات لكل منتج", "Photos and details for every product") },
    { title: L("تشكيلة متنوعة", "A wide range"), line: L("ألعاب وكتب وعلب جاهزة", "Toys, books and ready boxes") },
    { title: L("حسب السعر", "By price"), line: L("رتّب المنتجات من الأقل سعرًا", "Sort products from the lowest price") },
    { title: L("نساعدك في الاختيار", "Help choosing"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("أفكار لكل مناسبة", "Ideas for every occasion"),
    line: L("نراسلك عند وصول ألعاب وكتب جديدة.", "We write when new toys and books arrive."),
  },
  about: {
    line: L("ألعاب وكتب وعلب للأطفال.", "Toys, books and boxes for kids."),
    alt: L("كتب أطفال مصوّرة على رف", "Picture books for kids on a shelf"),
    title: L("هدية لكل عيد ميلاد", "A gift for every birthday"),
    text: L(
      "نرتّب الألعاب والكتب والعلب حسب القسم والسعر، لتجد المناسب بسهولة.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We sort toys, books and boxes by category and price, so the right one is easy to find.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تحتاج مساعدة في اختيار هدية؟ اسألنا.", "Stuck on a gift? Ask us."),
  },
  faq: {
    line: L("الألعاب والكتب والطلبات.", "Toys, books and orders."),
    items: [
      { question: L("كيف أختار هدية مناسبة؟", "How do I pick the right gift?"), answer: L("تصفّح حسب القسم والسعر، وتفاصيل كل منتج في صفحته. ولأي سؤال تواصل معنا.", "Browse by category and price; each product's page has its details. For any question, contact us.") },
      { question: L("هل يمكن إرسال الطلب إلى عنوان آخر؟", "Can I send an order to another address?"), answer: L("اكتب عنوان المستلم عند إتمام الطلب.", "Enter the recipient's address at checkout.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.rainbowWide, tall: PHOTOS.rainbowWide },
    banner: PHOTOS.giftsWide,
    story: PHOTOS.booksWide,
  },
};

export const DEMO = demoStore({
  name: L("هدايا الصغار", "Hadaya Kids"),
  description: L("هدايا أعياد الميلاد حسب القسم والسعر.", "Birthday gifts by category and price."),
  categories: [
    ["build", "مكعبات وتركيب", "Blocks & building", PHOTOS.numberBlocks],
    ["pretend", "لعب تمثيلي", "Pretend play", PHOTOS.toolKit],
    ["books", "كتب", "Books", PHOTOS.books],
    ["gifts", "علب هدايا", "Gift boxes", PHOTOS.giftsSmall],
    ["animals", "حيوانات", "Animals", PHOTOS.safari],
    ["dinos", "ديناصورات", "Dinosaurs", PHOTOS.dinos],
    ["baby", "للرضع والصغار", "Baby & toddler", PHOTOS.stacker],
    ["learning", "تعليمي", "Learning", PHOTOS.readers],
  ],
  products: [
    ["animal-friends-set", "animals", "طقم أصحاب الحيوانات", "Animal Friends Set", PHOTOS.safari, 390, { sold90: 74 }],
    ["wooden-tool-kit", "pretend", "حقيبة عدة خشبية", "Wooden Tool Kit", PHOTOS.toolKit, 480, { sold90: 96 }],
    ["first-readers-set", "learning", "طقم القراءة الأولى", "First Readers Set", PHOTOS.readers, 340, { sold90: 33 }],
    ["rainbow-block-set", "build", "طقم مكعبات قوس قزح", "Rainbow Block Set", PHOTOS.numberBlocks, 650, { isFeatured: true, rating: 4.9, sold90: 180 }],
    ["dinosaur-builders", "dinos", "ديناصورات تركيب", "Dinosaur Builders", PHOTOS.dinos, 560, { sold90: 41 }],
    ["first-birthday-box", "gifts", "علبة أول عيد ميلاد", "First Birthday Box", PHOTOS.stacker, 1150, { compareAtPrice: 1350, isFeatured: true, sold90: 58 }],
    ["bedtime-stories-box", "books", "علبة قصص قبل النوم", "Bedtime Stories Box", PHOTOS.books, 520, { rating: 4.8, sold90: 88 }],
    ["playroom-starter-set", "build", "طقم غرفة اللعب", "Playroom Starter Set", PHOTOS.bricks, 1450, { sold90: 19 }],
    ["party-gift-box", "gifts", "علبة هدايا الحفلة", "Party Gift Box", PHOTOS.giftsSmall, 890, { inStock: false, sold90: 24 }],
    ["rainbow-ring-stacker", "baby", "برج حلقات ملون", "Rainbow Ring Stacker", PHOTOS.stacker, 320, { sold90: 66 }],
    ["dinosaur-block-set", "build", "مكعبات ديناصورات", "Dinosaur Block Set", PHOTOS.dinos, 480, { sold90: 16 }],
    ["wooden-stacking-tower", "build", "برج تركيب خشبي", "Wooden Stacking Tower", PHOTOS.stacker, 360, { sold90: 14 }],
  ],
});
