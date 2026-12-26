/**
 * Warraq's demo store and its own copy: e-books sold as PDF and EPUB files.
 * The titles and the passage in the hero were written for this theme; no real
 * book or author is named. Covers are drawn (`library-media/editions/ebooks/`).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { deliverySteps, DELIVERY_QUESTIONS, ownCopy } from "../_digital";
import { digitalDemo } from "../_digital-store";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const PHOTO_FOLDER = "ebooks";
const about = editionPhoto(PHOTO_FOLDER, "scene-about");

export const OWN = ownCopy({
  "hero.chapter": L("الفصل الأول", "Chapter one"),
  "hero.passage": L(
    "وصل القطار إلى المحطة الأخيرة قبل الفجر بقليل. لم ينزل أحد سوى رجل يحمل حقيبة صغيرة وكتابًا بلا عنوان.\nسأل الحارس عن الطريق إلى الميناء، فأشار إليه بمصباحه ولم يقل شيئًا. كانت الرسالة في جيبه منذ عشرين عامًا، ولم يقرأها بعد.",
    "The train reached the last station a little before dawn. Nobody got off but a man with a small case and a book that had no title.\nHe asked the guard the way to the harbour. The guard pointed with his lamp and said nothing. The letter had been in the man's pocket for twenty years, and he had not read it yet.",
  ),
  "shelf.heading": L("على الرف الآن", "On the shelf now"),
  "shelf.line": L("اختر كتابًا من عنوانه.", "Pick a book by its spine."),
});

export const CONTENT: LookDefaults = {
  announcement: [L("كتب إلكترونية بصيغتي PDF وEPUB", "E-books in PDF and EPUB")],
  hero: {
    title: L("كتاب جديد يبدأ من هنا", "Your next book starts here"),
    line: L("روايات وكتب معرفة وأدلة عملية، تقرؤها على هاتفك أو جهازك اللوحي.", "Novels, non-fiction and practical guides to read on your phone or tablet."),
    cta: L("تصفّح الكتب", "Browse the books"),
    alt: L("كتاب مفتوح", "An open book"),
  },
  categories: { title: L("أقسام المكتبة", "Browse by subject"), line: L("من الرواية إلى المطبخ.", "From fiction to the kitchen.") },
  products: { primary: { title: L("وصل إلى المكتبة", "New on the list"), line: L("أحدث الكتب المضافة.", "The latest books added.") } },
  story: {
    title: L("اعرف الكتاب قبل شرائه", "Know the book before you buy"),
    text: L("تجد في صفحة كل كتاب نبذة عنه وعدد صفحاته وصيغ ملفاته، لتختار ما يناسب قراءتك.", "Each book's page has a summary, its page count and its file formats, so you can choose what suits your reading."),
    cta: L("كل الكتب", "All books"),
    alt: L("قارئ إلكتروني بين كتب مرصوصة", "An e-reader among stacked books"),
  },
  features: deliverySteps(L("من المتجر إلى جهازك", "From the shop to your screen"), { title: L("ابدأ القراءة", "Start reading"), line: L("حمّل الكتاب وافتحه في تطبيق القراءة الذي تستخدمه.", "Download the book and open it in the reading app you use.") }),
  newsletter: { title: L("رسالة لمحبّي القراءة", "A letter for readers"), line: L("عناوين جديدة ومقتطفات منها عبر البريد الإلكتروني.", "New titles and short extracts, by email.") },
  footer: { line: L("كتب إلكترونية في الرواية والمعرفة والحياة اليومية.", "E-books in fiction, knowledge and everyday life.") },
  about: {
    title: L("مكتبة تُحمل في الجيب", "A bookshop for your pocket"),
    line: L("كتب إلكترونية مختارة في أقسام واضحة.", "E-books in clear sections."),
    alt: L("قارئ إلكتروني بين كتب مرصوصة", "An e-reader among stacked books"),
    text: L(
      "نجمع كتبًا إلكترونية في الرواية والتاريخ والأعمال والطبخ وكتب الأطفال، بملفات تفتح على الهاتف والحاسوب.\nولكل كتاب صفحة تعرض نبذته وعدد صفحاته وصيغه.",
      "We bring together e-books in fiction, history, business, cooking and children's reading, in files that open on a phone or a computer.\nEach book has a page with its summary, page count and formats.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي كتاب أو صيغة.", "Ask us about any book or format.") },
  faq: {
    line: L("الصيغ والدفع والتحميل.", "Formats, payment and downloads."),
    items: [
      { question: L("على أي جهاز أقرأ الكتاب؟", "Which devices can I read on?"), answer: L("ملفات PDF تفتح على الهاتف والحاسوب، وملفات EPUB تفتح في تطبيقات القراءة.", "PDF files open on phones and computers, and EPUB files open in reading apps.") },
      ...DELIVERY_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { about, story: about },
};
export const DEMO = digitalDemo({
  folder: PHOTO_FOLDER,
  name: L("ورّاق", "Warraq"),
  description: L("كتب إلكترونية بصيغتي PDF وEPUB.", "E-books in PDF and EPUB."),
  categories: [
    ["novels", "روايات وقصص", "Novels & stories"],
    ["history", "تاريخ وسير", "History & lives"],
    ["work", "أعمال وعادات", "Work & habits"],
    ["cooking", "كتب الطبخ", "Cookbooks"],
    ["children", "كتب الأطفال", "Children's books"],
  ],
  items: [
    ["last-station", "novels", "المحطة الأخيرة", "The Last Station", 120, "رواية عن رسالة لم تُفتح منذ عشرين عامًا.", "A novel about a letter left unopened for twenty years."],
    ["city-of-lamps", "history", "مدينة المصابيح", "City of Lamps", 150, "كيف دخلت الإضاءة إلى شوارع المدن.", "How light came to city streets."],
    ["quiet-morning", "work", "صباح بلا إشعارات", "A Morning Without Alerts", 95, "دليل عملي لترتيب ساعات العمل الأولى.", "A practical guide to the first hours of work."],
    ["seven-windows", "novels", "سبع نوافذ", "Seven Windows", 110, "سبع قصص قصيرة في بيت واحد.", "Seven short stories set in one house."],
    ["moon-keeper", "children", "حارس القمر", "The Moon Keeper", 80, "حكاية مصوّرة لما قبل القراءة وحدها.", "A picture story to read together."],
    ["map-makers", "history", "صنّاع الخرائط", "The Map Makers", 160, "رحلات رسمت شكل العالم على الورق.", "The journeys that put the world on paper."],
    ["small-team", "work", "فريق صغير", "A Small Team", 130, "أدوات بسيطة لتنظيم العمل بين خمسة أشخاص.", "Simple tools to organise work between five people."],
    ["salt-road", "novels", "طريق الملح", "The Salt Road", 125, "رواية عن قافلة وتاجر وخريطة ناقصة.", "A novel of a caravan, a merchant and half a map."],
    ["home-bread", "cooking", "خبز البيت", "Home Bread", 140, "وصفات خبز بمقادير وخطوات واضحة.", "Bread recipes with clear amounts and steps."],
    ["one-pot", "cooking", "قدر واحدة", "One Pot", 115, "أطباق تُطهى في قدر واحدة.", "Meals cooked in a single pot."],
    ["market-table", "cooking", "مائدة السوق", "Market Table", 135, "وصفات تتبع خضراوات كل موسم.", "Recipes that follow each season's vegetables."],
    ["paper-boat", "children", "قارب من ورق", "Paper Boat", 75, "قصة قصيرة ومعها طريقة طيّ القارب.", "A short story with folding steps for the boat."],
    ["night-garden", "novels", "حديقة الليل", "The Night Garden", 105, "رواية قصيرة عن حديقة لا تفتح إلا ليلًا.", "A short novel about a garden that opens at night."],
    ["first-budget", "work", "أول ميزانية", "First Budget", 90, "شرح مبسّط للدخل والمصروفات مع جداول.", "Income and spending made simple, with tables."],
  ],
});
