/**
 * Raff's demo bookshop and its own copy: novels, poetry and stories, art and
 * cooking books, children's books, notebooks, pens and things for the desk.
 * Demo books carry the name of their kind, never the title of a real book, an
 * author or a quote. The copy says «الأرفف» or «المكتبة», never the theme's
 * own name. Pictures: `library-media/editions/raff/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "raff";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "collections.image_alt": L("مكتبة خشبية عالية وسلّم وكتب على طاولة", "Tall wooden bookcases, a ladder and books on a table"),
    "pile.heading": L("كومة هذا الشهر", "This month's pile"),
    "pile.button": L("كل الكتب", "All books"),
    "corners.heading": L("شعر وقصص قصيرة", "Poetry and short stories"),
    "corners.button": L("كل الشعر والقصص", "All poetry and stories"),
    "spread.heading": L("كتب كلها صور", "Books full of pictures"),
    "spread.button": L("كل كتب الأطفال", "All children's books"),
    "spread.image_alt": L("ثلاثة كتب أطفال عليها أرنب ودب وغيوم", "Three children's books with a rabbit, a bear and clouds"),
    "ruled.heading": L("دفاتر وأقلام وألوان", "Notebooks, pens and colours"),
    "ruled.button": L("كل الأدوات المكتبية", "All stationery"),
  },
  { "collections.image": P("scene-shop"), "pile.image": P("scene-library"), "spread.image": P("scene-picture-books") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("روايات وشعر وكتب أطفال ودفاتر وأقلام", "Novels, poetry, children's books, notebooks and pens")],
  hero: {
    title: L("كتب تُقرأ مرتين", "Books worth reading twice"),
    line: L("روايات وشعر وقصص وكتب مصوّرة، ودفاتر وأقلام للكتابة.", "Novels, poetry, stories and picture books, with notebooks and pens to write your own."),
    cta: L("تصفّح الكتب", "Browse the books"),
    alt: L("كومة من ثمانية كتب بأغلفة قماش ملوّنة", "A stack of eight books in coloured cloth covers"),
  },
  categories: { title: L("المحتويات", "Contents") },
  products: { primary: { title: L("على الطاولة الآن", "On the table now") } },
  newsletter: { title: L("كتاب جديد وصل", "A new book is in"), line: L("رسالة عند وصول كتب ودفاتر جديدة.", "A message when new books and notebooks arrive.") },
  footer: { line: L("روايات وشعر وكتب أطفال ودفاتر وأقلام.", "Novels, poetry, children's books, notebooks and pens.") },
  about: {
    title: L("كتب ودفاتر وأقلام", "Books, notebooks and pens"),
    line: L("من الرواية إلى القلم الرصاص.", "From the novel to the pencil."),
    text: L(
      "نبيع الروايات والشعر والقصص وكتب الأطفال وكتب الفنون والطبخ، ومعها الدفاتر والأقلام والألوان.\nلكل كتاب صفحة فيها غلافه ونوعه وسعره.",
      "We sell novels, poetry, stories, children's books and books on art and cooking, with notebooks, pens and colours beside them.\nEvery book has a page with its cover, its kind and its price.",
    ),
    alt: L("كتاب أخضر ونظارة على كرسي بجوار النافذة", "A green book and glasses on an armchair by the window"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن كتاب أو عن طلبك.", "Ask us about a book or your order.") },
  faq: {
    line: L("الكتب والدفاتر والطلب.", "Books, notebooks and ordering."),
    items: [
      { question: L("كيف أجد كتابًا؟", "How do I find a book?"), answer: L("ابحث باسمه، أو افتح القسم الذي ينتمي إليه.", "Search for its name, or open the category it belongs to.") },
      { question: L("كيف أحافظ على الكتاب؟", "How do I look after a book?"), answer: L("احفظه واقفًا بعيدًا عن الشمس والرطوبة، واستخدم فاصلًا بدل طيّ الصفحة.", "Keep it upright, away from sun and damp, and use a bookmark instead of folding the page.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-chair"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("رفّ", "Raff"),
  description: L("روايات وشعر وكتب أطفال ودفاتر وأقلام.", "Novels, poetry, children's books, notebooks and pens."),
  categories: [
    ["novels", "روايات", "Novels", "scene-novels"],
    ["poetry", "شعر وقصص", "Poetry and stories", "scene-poetry"],
    ["children", "كتب أطفال", "Children's books", "scene-children"],
    ["art", "فنون وطبخ", "Art and cooking", "scene-art"],
    ["notebooks", "دفاتر", "Notebooks", "scene-notebooks"],
    ["pens", "أقلام وألوان", "Pens and colours", "scene-pens"],
    ["desk", "المكتب", "For the desk", "scene-desk"],
  ],
  // The first ten lie on the table.
  items: [
    ["cover-moon", "novels", "رواية بحرية", "Sea novel", 240, "بدر فوق أمواج بنفسجية، غلاف ورقي.", "A full moon over violet waves, in paperback."],
    ["cover-birds", "novels", "رواية قصيرة", "Novella", 160, "خمسة طيور بيضاء على سماء حمراء.", "Five white birds on a red sky.", { featured: true }],
    ["cover-houses", "novels", "رواية عائلية", "Family novel", 285, "بيوت ملوّنة فوق بعضها، غلاف مقوّى.", "Colourful houses on a hillside, in hardcover.", { sold: 47 }],
    ["cover-palm", "novels", "رواية صيفية", "Summer novel", 210, "نخلة وشمس برتقالية على خلفية وردية.", "A palm and an orange sun on pink.", { sold: 44 }],
    ["cover-boat", "novels", "أدب رحلات", "Travel writing", 230, "مركب شراعي على ماء فيروزي.", "A sailing boat on turquoise water."],
    ["cover-pomegranate", "art", "كتاب المطبخ العربي", "Arab cooking book", 390, "وصفات مصوّرة، ورمانة على الغلاف.", "Recipes with photos, and a pomegranate on the cover."],
    ["cover-window", "novels", "رواية بوليسية", "Detective novel", 225, "نافذة مضيئة في جدار أزرق داكن.", "One lit window in a dark blue wall.", { sold: 48 }],
    ["cover-geometry", "art", "كتاب الزخرفة", "Pattern book", 460, "أشكال هندسية بالبرتقالي والأخضر.", "Geometric shapes in orange and green."],
    ["cover-mountains", "novels", "رواية مغامرات", "Adventure novel", 250, "جبال زرقاء وشمس حمراء.", "Blue mountains and a red sun."],
    ["cover-tea", "art", "كتاب الشاي والحلويات", "Tea and sweets book", 320, "كوب شاي بالنعناع على مفرش مربعات.", "Mint tea on a checked cloth."],

    ["book-blue", "poetry", "ديوان شعر", "Poetry collection", 220, "غلاف قماش أزرق وخطوط كالموج.", "Blue cloth with lines like waves."],
    ["book-marigold", "poetry", "قصص الصباح", "Morning stories", 245, "غلاف قماش أصفر وعليه شمس ذهبية.", "Yellow cloth with a golden sun."],
    ["book-terracotta", "poetry", "قصص قصيرة", "Short stories", 175, "غلاف ورقي بأقواس بلون الطوب.", "A paperback with brick-coloured arches."],
    ["poetry-set", "poetry", "مجموعة شعر من ثلاثة كتب", "Three-book poetry set", 690, "ثلاثة كتب بأغلفة قماش في علبة واحدة.", "Three cloth-bound books in one case.", { sold: 46 }],
    ["book-green", "poetry", "قصص خيالية", "Fantasy stories", 235, "غلاف قماش أخضر ونجمة ذهبية.", "Green cloth with one golden star."],
    ["book-cream", "poetry", "رسائل ومقالات", "Letters and essays", 190, "غلاف ورقي كريمي وغصن زيتون.", "A cream paperback with an olive branch."],
    ["book-oxblood", "poetry", "مختارات أدبية", "Literary selection", 310, "غلاف قماش أحمر داكن بإطار ذهبي.", "Dark red cloth in a golden frame."],
    ["landscape-picture-book", "poetry", "شعر وصور", "Poems and pictures", 260, "كتاب عرضي بأمواج زرقاء.", "A wide book with blue waves."],

    ["childrens-book", "children", "قصة المنطاد", "The balloon story", 145, "كتاب كبير مربّع كله رسومات.", "A large square book, drawn on every page."],
    ["cover-cat", "children", "قصة القط", "The cat story", 130, "قط برتقالي على خلفية خضراء.", "An orange cat on green.", { sold: 43 }],
    ["cover-stars", "children", "قصة الصاروخ", "The rocket story", 135, "صاروخ أحمر بين النجوم.", "A red rocket among the stars.", { sold: 45 }],
    ["lift-the-flap-book", "children", "كتاب افتح واكتشف", "Lift-the-flap book", 180, "صفحات سميكة ونوافذ تُفتح.", "Thick pages with flaps to open."],
    ["colouring-book", "children", "كتاب تلوين", "Colouring book", 75, "رسومات كبيرة بخطوط واضحة.", "Large drawings with clear lines."],

    ["leather-notebook", "notebooks", "دفتر جلد", "Leather notebook", 420, "جلد بني ورباط مطاطي.", "Brown leather with an elastic band."],
    ["spiral-notebooks", "notebooks", "ثلاثة دفاتر سلك", "Three spiral notebooks", 150, "أزرق وأصفر ووردي.", "Blue, yellow and pink."],
    ["blue-sketchbook", "notebooks", "دفتر رسم أزرق", "Blue sketchbook", 230, "غلاف مقوّى ورباط أسود.", "A hard cover and a black band."],
    ["notebook-set", "notebooks", "طقم دفاتر قماش", "Cloth notebook set", 340, "أخضر وأزرق وأصفر.", "Green, blue and yellow."],
    ["kraft-exercise-books", "notebooks", "دفاتر كرافت", "Kraft exercise books", 95, "خمسة دفاتر بورق أبيض.", "Five books of white paper."],
    ["black-sketchbook", "notebooks", "دفتر رسم أسود", "Black sketchbook", 260, "غلاف مقوّى وورق سميك.", "A hard cover and thick paper."],

    ["fountain-pen", "pens", "قلم حبر", "Fountain pen", 650, "أسود بحلقات ذهبية اللون.", "Black with gold-coloured rings."],
    ["yellow-pencils-set", "pens", "ستة أقلام رصاص", "Six pencils", 60, "أقلام صفراء بممحاة.", "Yellow pencils with erasers."],
    ["colour-pencils-tin", "pens", "ألوان خشبية", "Colour pencils", 190, "علبة معدنية وألوان كثيرة.", "A metal tin full of colours."],
    ["watercolor-pan-tin", "pens", "ألوان مائية", "Watercolours", 280, "اثنا عشر لونًا في علبة معدنية.", "Twelve colours in a metal tin."],
    ["brush-marker-set", "pens", "أقلام تلوين برأسين", "Brush markers", 310, "اثنا عشر قلمًا، لكل قلم رأسان.", "Twelve markers, each with two tips."],
    ["blue-pencil-case", "pens", "مقلمة زرقاء", "Blue pencil case", 140, "قماش أزرق وسحّاب.", "Blue fabric with a zip."],

    ["desk-lamp", "desk", "مصباح مكتب أخضر", "Green desk lamp", 1450, "زجاج أخضر وقاعدة نحاسية اللون.", "Green glass on a brass-coloured base."],
    ["bookends", "desk", "مسندا كتب", "Pair of bookends", 480, "معدن نحاسي اللون.", "Brass-coloured metal."],
    ["mesh-desk-organiser", "desk", "منظّم مكتب", "Desk organiser", 270, "شبك معدني أسود.", "Black metal mesh."],
    ["kraft-file-folders", "desk", "ملفات كرافت", "Kraft folders", 85, "ثلاثة ملفات بلسان علوي.", "Three folders with top tabs."],
  ],
});
