/**
 * Kotshena's demo store and its own content (the `digital-games` niche: games,
 * printables, planners and e-books sold as files).
 *
 * Covers and category pictures: drawn for this theme as vector art (cards with
 * a thick ink outline on flat colours; 2026-12-25), since a file has nothing to
 * photograph. No people, lettering or logos. They live in
 * `library-media/editions/digital-games/`: a square cover per product,
 * `scene-tile-1..6` in category order (4:3) and `scene-about`.
 *
 * Copy follows the template-copywriter skill. How a file arrives (paid online,
 * then a download link by email) is how the platform delivers every digital
 * product (`packages/lib/src/digital`), so it is true for any store. No React
 * here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

export const PHOTO_FOLDER = "digital-games";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** Kotshena's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("ألعاب وملفات رقمية تُحمَّل على جهازك", "Digital games and files to download on your device")],
  hero: {
    alt: L("بطاقة سؤال فوق بطاقتين مقلوبتين", "A question card over two face-down cards"),
    title: L("بطاقة واحدة تفتح ألف حديث", "One card starts many conversations"),
    line: L("ألعاب أسئلة وتحديات للأزواج والأصدقاء والعائلة، بصيغة PDF.", "Question and challenge games for couples, friends and family, in PDF."),
    cta: L("تصفّح الألعاب", "Browse the games"),
  },
  categories: {
    title: L("مع من ستلعب؟", "Who are you playing with?"),
    line: L("ألعاب ودفاتر وكتب رقمية لكل جلسة.", "Digital games, planners and books for every gathering."),
  },
  products: {
    primary: {
      title: L("أحدث الألعاب والملفات", "Newest games and files"),
      line: L("ملفات جاهزة للتحميل.", "Files ready to download."),
    },
  },
  features: {
    title: L("كيف يصلك الملف؟", "How do you get the file?"),
    items: [
      { title: L("اختر", "Choose"), line: L("اختر اللعبة أو الملف وأضفه إلى السلة.", "Pick a game or file and add it to the cart.") },
      { title: L("ادفع", "Pay"), line: L("ادفع أونلاين بوسائل الدفع المتاحة في المتجر.", "Pay online with the methods the shop accepts.") },
      { title: L("استلم الرابط", "Get the link"), line: L("بعد تأكيد الدفع يصلك رابط التحميل بالبريد الإلكتروني.", "Once payment is confirmed, the download link comes by email.") },
      { title: L("ابدأ اللعب", "Start playing"), line: L("حمّل الملف وافتحه من هاتفك أو اطبعه.", "Download the file, then open it on your phone or print it.") },
    ],
  },
  newsletter: {
    title: L("ألعاب جديدة في بريدك", "New games in your inbox"),
    line: L("رسالة عند إضافة لعبة أو ملف جديد.", "A message when a new game or file is added."),
  },
  footer: { line: L("ألعاب وملفات رقمية للأزواج والأصدقاء والعائلة.", "Digital games and files for couples, friends and family.") },
  about: {
    title: L("ألعاب تجمع الناس حول سؤال", "Games that gather people around a question"),
    line: L("ملفات رقمية تفتحها متى شئت.", "Digital files you open whenever you like."),
    alt: L("هاتف يعرض بطاقة أسئلة وحوله أوراق لعب ونرد", "A phone showing a question card, with playing cards and a die around it"),
    text: L(
      "نقدّم ألعاب أسئلة وتحديات للأزواج والأصدقاء والعائلة، ومعها ملفات للطباعة ودفاتر تخطيط وكتب إلكترونية.\nوتجد في صفحة كل ملف محتواه وصيغته، لتعرف ما ستحصل عليه قبل الشراء.",
      "We offer question and challenge games for couples, friends and families, along with printables, planners and e-books.\nEach file's page lists its contents and format, so you know what you get before you buy.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي لعبة أو ملف.", "Ask us about any game or file."),
  },
  faq: {
    line: L("التحميل والدفع والملفات.", "Downloads, payment and files."),
    items: [
      { question: L("كيف أستلم الملف؟", "How do I get my file?"), answer: L("بعد تأكيد الدفع يصلك رابط التحميل على بريدك الإلكتروني.", "Once payment is confirmed, the download link is sent to your email.") },
      { question: L("هل يصلني منتج مطبوع؟", "Do I receive a printed product?"), answer: L("لا، المنتجات الرقمية ملفات تُحمَّل على جهازك.", "No. Digital products are files you download on your device.") },
      { question: L("متى أحمّل الملف؟", "When should I download the file?"), answer: L("حمّله واحفظه على جهازك فور وصول الرابط، لأن للرابط مدة محددة.", "Download and save it as soon as the link arrives, because the link expires.") },
      { question: L("هل يمكنني الدفع عند الاستلام؟", "Can I pay on delivery?"), answer: L("لا، تُدفع المنتجات الرقمية أونلاين لأنها لا تُشحن.", "No. Digital products are paid online because nothing is shipped.") },
      { question: L("كيف ألعب؟", "How do I play?"), answer: L("تجد طريقة اللعب وعدد اللاعبين في صفحة كل لعبة.", "Each game's page explains how to play and for how many players.") },
    ],
  },
  custom: {
    "hero-card": L("ما أجمل ذكرى بيننا؟", "What is our best memory together?"),
    "deck-title": L("جرّب بطاقة", "Try a card"),
    "deck-line": L("اقلب أي بطاقة واسأل من يجلس بجانبك.", "Turn any card and ask the person beside you."),
    "deck-more": L("المزيد من الأسئلة في", "More questions in"),
    "card-1": L("لو سافرنا غدًا، فإلى أين نذهب؟", "If we left tomorrow, where would we go?"),
    "card-1-label": L("للأزواج", "Couples"),
    "card-2": L("من منا يتأخر دائمًا عن الموعد؟", "Which of us is always late?"),
    "card-2-label": L("للأصدقاء", "Friends"),
    "card-3": L("ما القصة التي نضحك عليها كل مرة؟", "Which story makes us laugh every time?"),
    "card-3-label": L("للعائلة", "Family"),
    "card-4": L("ما الشيء الذي لا يعرفه أحد عنك؟", "What does nobody know about you?"),
    "card-4-label": L("للجميع", "Everyone"),
  },
  photos: { about: scene("about"), story: scene("about") },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/** Newest first. The two grids show the first eight; none is a printable, the category row's own. */
const items: Item[] = [
  ["couple-questions", "couples", "بطاقات أسئلة للأزواج", "Couples question cards", 120, "ملف PDF فيه بطاقات أسئلة لشخصين.", "A PDF of question cards for two."],
  ["friends-challenges", "friends", "تحديات الأصدقاء", "Friends' challenges", 95, "ملف PDF فيه بطاقات تحديات للمجموعات.", "A PDF of challenge cards for groups."],
  ["weekly-planner", "planners", "مخطط أسبوعي", "Weekly planner", 60, "صفحات أسبوعية تُملأ على الجهاز أو تُطبع.", "Weekly pages to fill in on a device or print."],
  ["family-trivia", "family", "مسابقة معلومات للعائلة", "Family trivia", 90, "أسئلة معلومات عامة مع الإجابات.", "General knowledge questions with answers."],
  ["outing-ideas", "couples", "أفكار نزهات لشخصين", "Outing ideas for two", 110, "بطاقات أفكار لنزهات بسيطة.", "Cards with ideas for simple outings."],
  ["who-knows-me", "friends", "من يعرفني أكثر", "Who knows me best", 85, "لعبة أسئلة تُلعب من الهاتف.", "A question game played on the phone."],
  ["games-guide", "ebooks", "دليل ألعاب الجلسات", "Party games guide", 70, "كتاب إلكتروني فيه قواعد ألعاب جماعية.", "An e-book of group game rules."],
  ["charades-words", "family", "كلمات التمثيل الصامت", "Charades words", 80, "بطاقات كلمات للتمثيل الصامت.", "Word cards for charades."],
  ["colouring-pages", "printables", "صفحات تلوين", "Colouring pages", 45, "رسومات بسيطة جاهزة للطباعة.", "Simple drawings ready to print."],
  ["memory-cards", "family", "بطاقات الذاكرة", "Memory cards", 65, "أزواج بطاقات تُطبع وتُقص.", "Card pairs to print and cut."],
  ["budget-planner", "planners", "مخطط الميزانية", "Budget planner", 70, "جداول شهرية للدخل والمصروفات.", "Monthly tables for income and spending."],
  ["treasure-map", "printables", "خريطة البحث عن الكنز", "Treasure hunt map", 75, "خريطة وبطاقات أدلة للطباعة.", "A map and clue cards to print."],
  ["conversation-cards", "friends", "بطاقات لبدء الحديث", "Conversation cards", 75, "أسئلة خفيفة لبداية أي جلسة.", "Light questions to open any gathering."],
  ["recipes-ebook", "ebooks", "كتاب وصفات منزلية", "Home recipes e-book", 90, "كتاب إلكتروني بوصفات وخطوات واضحة.", "An e-book of recipes with clear steps."],
  ["crossword", "printables", "كلمات متقاطعة للطباعة", "Printable crosswords", 40, "شبكات كلمات متقاطعة مع الحلول.", "Crossword grids with solutions."],
  ["travel-planner", "planners", "مخطط رحلات", "Travel planner", 65, "صفحات للحجوزات والأماكن والأمتعة.", "Pages for bookings, places and packing."],
  ["memories-notebook", "couples", "دفتر ذكريات لشخصين", "Memories notebook for two", 100, "دفتر رقمي للصور والمواقف.", "A digital notebook for photos and moments."],
  ["phone-photos-guide", "ebooks", "دليل التصوير بالهاتف", "Phone photography guide", 120, "كتاب إلكتروني عن الإضاءة والتكوين.", "An e-book on light and composition."],
];

const catalogue = demoStore({
  name: L("كوتشينة", "Kotshena"),
  description: L("ألعاب وملفات رقمية للأزواج والأصدقاء والعائلة.", "Digital games and files for couples, friends and family."),
  categories: [
    ["couples", "ألعاب للأزواج", "Couples games", scene("tile-1")],
    ["friends", "ألعاب للأصدقاء", "Friends games", scene("tile-2")],
    ["family", "ألعاب للعائلة", "Family games", scene("tile-3")],
    ["printables", "ملفات للطباعة", "Printables", scene("tile-4")],
    ["planners", "دفاتر تخطيط", "Planners", scene("tile-5")],
    ["ebooks", "كتب إلكترونية", "E-books", scene("tile-6")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
