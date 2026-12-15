/**
 * Hekaya's demo store and its own content (`hekaya` with no niche pack): the
 * tree template's children's bookshop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree template (2026-10-20): books
 * on shelves, wooden letter and number blocks. No children, parents, hands
 * or readable titles; no new photo. Hero: wooden animals on a stack of books
 * (3661201); story and about: shelves full of colourful books (4887260);
 * tiles and products as before.
 *
 * Gone with the tree template: the year in numbers (62,000 books, the
 * governorates, the parents' rating), the publishers (invented), the shop's
 * address, the age lines (a template makes no age claim for a book) and the
 * "why" points that named the store.
 *
 * Its copy never says «حكاية» or "Hekaya": the Liquid checks refuse a theme's
 * name inside a section's settings («قصص» says the stories).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  animalsOnBooks: pexels(3661201),
  animalsOnBooksTall: pexels(3661201, 900),
  shelfBooks: pexels(7703324, 900),
  bookcase: pexels(4887260, 900),
  bookcaseWide: pexels(4887260),
  alphabet: pexels(1822568, 900),
  numberBlocks: pexels(311268, 900),
  sorter: pexels(6693309, 900),
  stacker: pexels(9271761, 900),
  animalsSmall: pexels(3661201, 900),
};

/** Hekaya's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("قصص مصوّرة بالعربية والإنجليزية", "Picture books in Arabic and English"),
    L("اللغة وعدد الصفحات لكل كتاب", "Language and page count for every book"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("كتب مصوّرة وقصص بالعربية والإنجليزية.", "Picture books and stories in Arabic and English.") },
  hero: {
    alt: L("حيوانات خشب فوق كومة كتب", "Wooden animals on a stack of books"),
    eyebrow: L("جديد الشهر", "New this month"),
    title: L("كتب وقصص للقرّاء الصغار", "Books and stories for young readers"),
    line: L("كتب مصوّرة وقصص بالعربية والإنجليزية، وألعاب للتعلّم.", "Picture books and stories in Arabic and English, with learning toys."),
    cta: L("تسوّق الكتب", "Shop books"),
  },
  categories: { title: L("رفوف المكتبة", "The shelves") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الكتب التي يختارها القرّاء أكثر.", "The books readers pick most.") } },
  features: {
    title: L("في صفحة كل كتاب", "On every book's page"),
    items: [
      { title: L("اللغة", "Language"), line: L("عربي أو إنجليزي أو بلغتين.", "Arabic, English or both.") },
      { title: L("الصفحات", "Pages"), line: L("عدد الصفحات ونوع الغلاف.", "The page count and the cover type.") },
      { title: L("الصور", "Photos"), line: L("صور الكتاب وغلافه.", "Photos of the book and its cover.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن كتاب.", "Contact us with any question about a book.") },
    ],
  },
  story: {
    alt: L("رفوف مليئة بكتب ملوّنة", "Shelves full of colourful books"),
    eyebrow: L("المكتبة", "The bookshop"),
    title: L("كتب لكل قارئ صغير", "Books for every young reader"),
    text: L(
      "قصص مصوّرة وكتب للقراءة الأولى بالعربية والإنجليزية، مع مكعبات وألعاب للتعلّم.",
      "Picture books and first readers in Arabic and English, with blocks and learning toys.",
    ),
    cta: L("من نحن", "About us"),
  },
  newsletter: {
    title: L("اعرف الكتب الجديدة أولًا", "Hear about new books first"),
    line: L("نراسلك عند وصول كتب وقصص جديدة.", "We write when new books and stories arrive."),
  },
  about: {
    line: L("مكتبة أطفال بكتب عربية وإنجليزية.", "A children's bookshop of Arabic and English books."),
    alt: L("رفوف مليئة بكتب ملوّنة", "Shelves full of colourful books"),
    title: L("كتب نختارها بعناية", "Books we choose with care"),
    text: L(
      "نختار كتبًا مصوّرة وقصصًا بالعربية والإنجليزية، ونكتب اللغة وعدد الصفحات لكل كتاب.\nتواصل معنا لأي سؤال عن كتاب.",
      "We choose picture books and stories in Arabic and English, and list each book's language and page count.\nContact us with any question about a book.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي كتاب أو قصة.", "Ask us about any book or story."),
  },
  faq: {
    line: L("الكتب واللغات والطلبات.", "Books, languages and orders."),
    items: [
      { question: L("كيف أختار كتابًا مناسبًا؟", "How do I choose the right book?"), answer: L("تجد اللغة وعدد الصفحات ووصف القصة في صفحة كل كتاب، ويمكنك التصفح حسب القسم.", "Each book's page gives its language, page count and story, and you can browse by shelf.") },
      { question: L("هل الكتب بالعربية أم بالإنجليزية؟", "Are the books in Arabic or English?"), answer: L("لغة كل كتاب مكتوبة في صفحته.", "Each book's page gives its language.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.animalsOnBooks, tall: PHOTOS.animalsOnBooksTall },
    story: PHOTOS.bookcaseWide,
  },
};

export const DEMO = demoStore({
  name: L("مكتبة حكاية", "Hekaya Books"),
  description: L("قصص بالعربية والإنجليزية للقرّاء الصغار.", "Arabic and English stories for little readers."),
  categories: [
    // Learn and play first, so the category carousel (the 1st category) shows a full row.
    ["play", "تعلّم والعب", "Learn & play", PHOTOS.alphabet],
    ["arabic", "قصص عربية", "Arabic stories", PHOTOS.shelfBooks],
    ["english", "كتب إنجليزية", "English books", PHOTOS.bookcase],
    ["blocks", "مكعبات", "Blocks", PHOTOS.numberBlocks],
    ["animals", "حكايات الحيوانات", "Animal tales", PHOTOS.animalsOnBooks],
  ],
  products: [
    ["bedtime-stories-box", "arabic", "علبة قصص قبل النوم", "Bedtime Stories Box", PHOTOS.shelfBooks, 650, { isFeatured: true, rating: 4.9, sold90: 340 }],
    ["animal-stories-set", "animals", "طقم حكايات الحيوانات", "Animal Stories Set", PHOTOS.animalsSmall, 520, { sold90: 120 }],
    ["first-readers-set", "english", "طقم القارئ الأول", "First Readers Set", PHOTOS.bookcase, 780, { rating: 4.8, sold90: 186 }],
    ["story-bin-mixed-ages", "english", "صندوق قصص لأعمار متنوعة", "Story Bin, Mixed Ages", PHOTOS.shelfBooks, 990, { compareAtPrice: 1250, sold90: 41 }],
    ["arabic-letters-blocks", "play", "مكعبات الحروف", "Arabic Letters Blocks", PHOTOS.alphabet, 590, { isFeatured: true, sold90: 72 }],
    ["counting-blocks", "blocks", "مكعبات العد", "Rainbow Counting Blocks", PHOTOS.numberBlocks, 520, { compareAtPrice: 620, sold90: 118 }],
    ["shape-sorter", "play", "لعبة الأشكال", "Shape Sorter", PHOTOS.sorter, 320, { sold90: 41 }],
    ["learn-to-count-blocks", "play", "مكعبات تعلّم العد", "Learn-to-Count Blocks", PHOTOS.numberBlocks, 450, { sold90: 52 }],
    ["learning-stacker", "play", "برج الحلقات", "Learning Stacker", PHOTOS.stacker, 260, { inStock: false, sold90: 30 }],
  ],
});
