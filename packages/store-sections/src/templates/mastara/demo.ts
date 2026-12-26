/**
 * Mastara's demo store and its own copy: design templates and assets sold as
 * editable files. Programs are named only as file formats (PSD, AI, PPTX).
 * Covers are drawn (`library-media/editions/design-templates/`). No React here.
 */
import { L } from "../../designs/_kit";
import { deliverySteps, DELIVERY_QUESTIONS, ownCopy } from "../_digital";
import { digitalDemo } from "../_digital-store";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const PHOTO_FOLDER = "design-templates";
const about = editionPhoto(PHOTO_FOLDER, "scene-about");

export const OWN = ownCopy({
  "sizes.heading": L("مقاسات جاهزة للنشر والطباعة", "Sizes ready to post and print"),
  "sizes.line": L("تجد مقاس كل قالب وصيغة ملفه في صفحته.", "Each template's page gives its size and file format."),
  "sizes.size.0.name": L("منشور مربع", "Square post"),
  "sizes.size.0.measure": L("1080 × 1080", "1080 × 1080"),
  "sizes.size.1.name": L("قصة", "Story"),
  "sizes.size.1.measure": L("1080 × 1920", "1080 × 1920"),
  "sizes.size.2.name": L("شريحة عرض", "Slide"),
  "sizes.size.2.measure": L("1920 × 1080", "1920 × 1080"),
  "sizes.size.3.name": L("صفحة مطبوعة", "Printed page"),
  "sizes.size.3.measure": L("210 × 297 mm", "210 × 297 mm"),
  "features.heading": L("ملفات مرتّبة يسهل العمل عليها", "Tidy files that are easy to work in"),
  "features.feature.0.title": L("نصوص قابلة للتعديل", "Editable text"),
  "features.feature.0.line": L("اكتب عنوانك مكان النص الأصلي.", "Type your own words over the sample."),
  "features.feature.1.title": L("ألوان تتغيّر معًا", "Linked colours"),
  "features.feature.1.line": L("غيّر لون الهوية مرة واحدة.", "Change the brand colour once."),
  "features.feature.2.title": L("طبقات مسمّاة", "Named layers"),
  "features.feature.2.line": L("تصل إلى أي عنصر من اسمه.", "Find any part by its name."),
  "features.feature.3.title": L("مقاسات واضحة", "Clear sizes"),
  "features.feature.3.line": L("مقاس كل ملف مكتوب في صفحته.", "Every file's size is on its page."),
});

export const CONTENT: LookDefaults = {
  announcement: [L("قوالب وتصاميم رقمية قابلة للتعديل", "Editable digital templates and designs")],
  hero: {
    title: L("ابدأ تصميمك من قالب جاهز", "Start from a ready template"),
    line: L("منشورات وعروض وهويات وأيقونات بملفات مفتوحة تعدّلها كما تريد.", "Posts, slides, brand kits and icons as open files you edit your way."),
    cta: L("تصفّح القوالب", "Browse the templates"),
    alt: L("لوحة تصميم", "A design canvas"),
  },
  categories: { title: L("ماذا ستصمّم اليوم؟", "What are you making today?"), line: L("قوالب مرتّبة حسب الاستخدام.", "Templates sorted by use.") },
  products: { primary: { title: L("أحدث القوالب", "Newest templates"), line: L("ملفات مفتوحة للتعديل.", "Open files, ready to edit.") } },
  features: deliverySteps(L("من القالب إلى تصميمك", "From template to your design"), { title: L("عدّل وانشر", "Edit and publish"), line: L("افتح الملف في برنامج التصميم وضع نصوصك وصورك.", "Open the file in your design program and add your words and pictures.") }),
  newsletter: { title: L("قوالب جديدة في بريدك", "New templates in your inbox"), line: L("رسالة عند إضافة مجموعة جديدة.", "A message when a new set is added.") },
  footer: { line: L("قوالب وأيقونات وملفات تصميم للأفراد والمتاجر.", "Templates, icons and design files for people and shops.") },
  about: {
    title: L("قوالب تختصر أول خطوة", "Templates for the first step"),
    line: L("ملفات مفتوحة ومرتّبة.", "Open, tidy files."),
    alt: L("شاشة تعرض لوحات تصميم وحولها بطاقات ألوان", "A screen of artboards with colour cards around it"),
    text: L(
      "نصمّم قوالب للمنشورات والعروض والهويات والمطبوعات، بملفات مفتوحة وطبقات مسمّاة.\nوتذكر صفحة كل قالب مقاسه وصيغة ملفه والبرنامج الذي يفتحه.",
      "We design templates for posts, slides, brand kits and print, as open files with named layers.\nEach template's page gives its size, its file format and the program that opens it.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي قالب أو صيغة.", "Ask us about any template or format.") },
  faq: {
    line: L("البرامج والملفات والدفع.", "Programs, files and payment."),
    items: [
      { question: L("بأي برنامج أفتح القالب؟", "Which program opens the template?"), answer: L("تجد صيغة الملف والبرنامج المناسب في صفحة كل قالب.", "Each template's page names its file format and the program it needs.") },
      ...DELIVERY_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { about, story: about },
};

export const DEMO = digitalDemo({
  folder: PHOTO_FOLDER,
  name: L("مسطرة", "Mastara"),
  description: L("قوالب وتصاميم رقمية قابلة للتعديل.", "Editable digital templates and designs."),
  categories: [
    ["social", "منشورات التواصل", "Social posts"],
    ["slides", "عروض تقديمية", "Presentations"],
    ["brand", "هويات بصرية", "Brand kits"],
    ["icons", "أيقونات ورسومات", "Icons & drawings"],
    ["print", "مطبوعات", "Print"],
  ],
  items: [
    ["shop-posts", "social", "منشورات متجر إلكتروني", "Online shop posts", 220, "ثلاثون منشورًا مربعًا بصيغة PSD.", "Thirty square posts in PSD."],
    ["pitch-deck", "slides", "عرض فكرة مشروع", "Project pitch deck", 280, "أربع وعشرون شريحة بصيغة PPTX.", "Twenty-four slides in PPTX."],
    ["cafe-brand", "brand", "هوية مقهى", "Café brand kit", 450, "شعار وألوان وقوائم بصيغة AI.", "Logo, colours and menus in AI."],
    ["story-set", "social", "قصص يومية", "Daily stories", 180, "عشرون قصة طولية قابلة للتعديل.", "Twenty tall stories, all editable."],
    ["invoice-set", "print", "فواتير وعروض أسعار", "Invoices and quotes", 120, "صفحات مقاس A4 بصيغتي DOCX وPDF.", "A4 pages in DOCX and PDF."],
    ["report-slides", "slides", "تقرير سنوي", "Annual report slides", 260, "شرائح للأرقام والرسوم البيانية.", "Slides for figures and charts."],
    ["studio-brand", "brand", "هوية استوديو", "Studio brand kit", 480, "شعار وبطاقات وأوراق رسمية.", "Logo, cards and stationery."],
    ["quote-posts", "social", "منشورات اقتباسات", "Quote posts", 140, "أربعون خلفية للنصوص القصيرة.", "Forty backgrounds for short text."],
    ["shop-icons", "icons", "أيقونات متاجر", "Shop icons", 160, "ستون أيقونة بصيغة SVG.", "Sixty icons in SVG."],
    ["plant-drawings", "icons", "رسومات نباتية", "Plant drawings", 190, "خمس وعشرون رسمة بخلفية شفافة.", "Twenty-five drawings on clear backgrounds."],
    ["geometric-patterns", "icons", "أنماط هندسية", "Geometric patterns", 170, "ثمانية عشر نمطًا متكررًا.", "Eighteen repeating patterns."],
    ["event-flyer", "print", "دعوات فعاليات", "Event flyers", 130, "ستة تصاميم مقاس A5.", "Six designs in A5."],
    ["lesson-slides", "slides", "عرض للدروس", "Lesson slides", 200, "شرائح للعناوين والأسئلة والتمارين.", "Slides for titles, questions and exercises."],
    ["bakery-brand", "brand", "هوية مخبز", "Bakery brand kit", 430, "شعار وملصقات عبوات وبطاقات.", "Logo, pack labels and cards."],
  ],
});
